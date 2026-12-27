#!/bin/bash
# Restore one Coast backup into an empty data directory, or rehearse that and
# leave nothing behind. Coast itself never starts here: a restored copy holds
# live provider credentials and queued work that it would otherwise send.
set -Eeuo pipefail
umask 077

usage() {
  cat <<'TEXT'
Usage: coast-restore [--rehearse] [--snapshot DIRECTORY] [--key FILE]

  --rehearse   Restore, check the result, then delete the restored copy.
  --snapshot   One backup folder with manifest.json (default /restore/snapshot).
  --key        The private recovery key (default /restore/recovery-key.pem).

COAST_DATA_DIR (default /data) must be empty. The key's passphrase is asked for,
or read from the file named by COAST_RECOVERY_PASSPHRASE_FILE.
TEXT
}
fail() { printf 'Coast restore: %s\n' "$1" >&2; exit 1; }

rehearse=false
snapshot=/restore/snapshot
key=/restore/recovery-key.pem
while (($#)); do
  case "$1" in
    --rehearse) rehearse=true; shift;;
    --snapshot) snapshot="${2:?}"; shift 2;;
    --key) key="${2:?}"; shift 2;;
    -h | --help) usage; exit 0;;
    *) usage >&2; exit 2;;
  esac
done

data_dir="${COAST_DATA_DIR:-/data}"
pg_bin=/usr/lib/postgresql/19/bin
source /usr/local/lib/coast-container-storage.sh

[[ -d "$snapshot" ]] || fail "no backup folder at $snapshot."
[[ -r "$key" ]] || fail "no readable recovery key at $key."
mkdir -p -- "$data_dir"
[[ -z "$(find "$data_dir" -mindepth 1 -maxdepth 1 ! -name lost+found -print -quit)" ]] ||
  fail "$data_dir is not empty. Restore into a new folder; existing Coast data is never replaced."

work_dir="$(mktemp -d)"
postgres_running=false
complete=false
finish() {
  local status=$?
  trap - EXIT
  trap '' TERM INT
  if [[ "$postgres_running" == true ]]; then
    gosu postgres "$pg_bin/pg_ctl" stop -D "$pg_data" -m fast -t 60 >/dev/null 2>&1 ||
      gosu postgres "$pg_bin/pg_ctl" stop -D "$pg_data" -m immediate -t 20 >/dev/null 2>&1 || true
  fi
  rm -rf -- "$work_dir"
  # The folder was empty when this began, so everything here came from this run.
  if [[ "$complete" != true || "$rehearse" == true ]]; then
    find "$data_dir" -mindepth 1 -maxdepth 1 ! -name lost+found -exec rm -rf -- {} +
  fi
  exit "$status"
}
trap finish EXIT
trap 'exit 143' TERM
trap 'exit 130' INT

started=$SECONDS
echo 'Checking the backup files...'
bun /app/scripts/container-restore.ts verify "$snapshot"

passphrase="$work_dir/passphrase"
if [[ -n "${COAST_RECOVERY_PASSPHRASE_FILE:-}" ]]; then
  cat -- "$COAST_RECOVERY_PASSPHRASE_FILE" > "$passphrase"
elif openssl pkey -in "$key" -passin pass: -noout >/dev/null 2>&1; then
  : > "$passphrase"
else
  [[ -t 0 ]] || fail 'the recovery key has a passphrase. Run with a terminal (-it), or set COAST_RECOVERY_PASSPHRASE_FILE.'
  read -r -s -p 'Recovery key passphrase: ' secret; echo
  printf '%s\n' "$secret" > "$passphrase"
  unset secret
fi
openssl pkey -in "$key" -passin "file:$passphrase" -noout >/dev/null 2>&1 ||
  fail 'the recovery key cannot be opened. Check the file and its passphrase.'
unseal() {
  openssl cms -decrypt -inform DER -binary -inkey "$key" -passin "file:$passphrase" -in "$snapshot/$1" 2>/dev/null
}

echo 'Restoring secrets and avatars...'
prepare_coast_storage "$data_dir"
lock_coast_storage "$data_dir"
unseal app-files.cms | tar -xz --no-same-owner -C "$data_dir" 2>/dev/null ||
  fail 'the app files cannot be decrypted. This recovery key does not match the backup.'
prepare_coast_storage "$data_dir"
if [[ -d "$data_dir/avatars" ]]; then chown -R coast:coast -- "$data_dir/avatars" 2>/dev/null || true; fi
password_file="$data_dir/secrets/database-password"
[[ -s "$password_file" && -s "$data_dir/secrets/credentials.key" ]] || fail 'the backup holds no Coast secrets.'
database_password="$(cat "$password_file")"
[[ "$database_password" =~ ^[a-f0-9]{64}$ ]] || fail 'the database credential in the backup is invalid.'

echo 'Restoring the database...'
pg_data="$(bundled_postgres_directory "$data_dir")"
if [[ "$pg_data" != "$data_dir/postgres" ]]; then prepare_postgres_storage "$data_dir/postgres"; fi
prepare_postgres_storage "$pg_data"
printf '%s\n' "$database_password" > "$work_dir/init-password"
chmod 711 "$work_dir"
chown postgres:postgres "$work_dir/init-password"
gosu postgres "$pg_bin/initdb" -D "$pg_data" --username=postgres --encoding=UTF8 --locale=C.UTF-8 \
  --auth-local=trust --auth-host=scram-sha-256 --pwfile="$work_dir/init-password" > /dev/null
postgres_running=true
gosu postgres "$pg_bin/pg_ctl" start -D "$pg_data" -w -t 60 -l "$pg_data/restore.log" \
  -o '-c listen_addresses=127.0.0.1 -c unix_socket_directories=/var/run/postgresql' > /dev/null
as_postgres() { gosu postgres "$pg_bin/$1" -h /var/run/postgresql -U postgres "${@:2}"; }
as_postgres psql -d postgres -v ON_ERROR_STOP=1 -q <<< "CREATE ROLE coast LOGIN PASSWORD '$database_password'"
as_postgres createdb --template=template0 --encoding=UTF8 --owner=coast coast
unseal database.cms | as_postgres pg_restore --exit-on-error -d coast ||
  fail 'the database cannot be restored from this backup. If no other error is shown above, the container ran out of memory: opening the backup needs about three times the size of database.cms.'
as_postgres psql -d coast -q -c 'ANALYZE'

echo 'Checking the restored copy...'
gosu coast env COAST_DATA_DIR="$data_dir" DATABASE_URL="postgresql://coast:$database_password@127.0.0.1:5432/coast" \
  bun /app/scripts/container-restore.ts check
gosu postgres "$pg_bin/pg_ctl" stop -D "$pg_data" -m fast -t 120 > /dev/null
postgres_running=false
rm -f -- "$pg_data/restore.log"
complete=true
echo "Finished in $((SECONDS - started)) seconds."
if [[ "$rehearse" == true ]]; then
  echo 'Rehearsal passed. The restored copy is being deleted; Coast was not started.'
else
  echo "Restored into $data_dir. Start Coast with this folder as its data folder. Coast then signs in to your services and sends work that was still queued when the backup was made, so stop the old Coast first."
fi
