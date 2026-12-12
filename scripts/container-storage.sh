#!/bin/bash

# These helpers run in the root entrypoint before either service is started.
# A failed chown is tolerated only after permissions and the target process's
# actual access have been checked. PostgreSQL additionally requires its data
# directory to be owned by the postgres UID.

storage_error() {
  printf 'Coast storage: %s\n' "$1" >&2
  exit 1
}

path_mode() {
  stat -c '%a' -- "$1" 2>/dev/null
}

path_uid() {
  stat -c '%u' -- "$1" 2>/dev/null
}

postgres_storage_error() {
  storage_error "$1 Use a POSIX-compatible managed volume or set DATABASE_URL to an external PostgreSQL database."
}

secure_mode() {
  local path="$1" expected="$2" description="$3" actual
  if chmod "$expected" -- "$path" 2>/dev/null; then return 0; fi
  actual="$(path_mode "$path")" || storage_error "cannot verify permissions on $description ($path)."
  [[ "$actual" == "$expected" ]] || storage_error "$description ($path) must have mode $expected; chmod was denied and its current mode is $actual."
}

write_probe() {
  local user="$1" path="$2" description="$3"
  if ! gosu "$user" bash -c '
    set -e
    probe="$1/.coast-write-test-$$-${RANDOM}"
    (umask 077; : > "$probe")
    test -r "$probe" && test -w "$probe"
    rm -f -- "$probe"
  ' _ "$path"; then
    storage_error "$description ($path) is not readable and writable by $user. Correct the host ownership or permissions, or use a POSIX-compatible managed volume."
  fi
}

private_secret_tree() {
  local root="$1" path
  # A secret directory must not contain links that could escape its private
  # boundary. Tighten existing regular-file permissions as well as the root.
  if find "$root" -type l -print -quit | grep -q .; then
    storage_error "the secrets directory ($root) contains a symbolic link; remove it and restart."
  fi
  while IFS= read -r -d '' path; do
    secure_mode "$path" 700 "secrets directory"
  done < <(find "$root" -type d -print0)
  while IFS= read -r -d '' path; do
    secure_mode "$path" 600 "secret file"
    if ! gosu coast test -r "$path"; then
      storage_error "Coast cannot read the existing secret $path. Correct its host ownership to UID $(id -u coast) and restart."
    fi
  done < <(find "$root" -type f -print0)
}

prepare_coast_storage() {
  local data_dir="$1" path
  if ! mkdir -p -- "$data_dir" "$data_dir/secrets" "$data_dir/artwork" "$data_dir/runtime"; then
    storage_error "cannot create the required directories under $data_dir. Make the mount writable by the container administrator."
  fi

  # Probe each required path. A failed chown is an unsupported capability only
  # if the filesystem itself still meets the required mode and access checks.
  local ownership_supported=true
  for path in "$data_dir" "$data_dir/secrets" "$data_dir/artwork" "$data_dir/runtime"; do
    if ! chown coast:coast -- "$path" 2>/dev/null; then ownership_supported=false; fi
  done
  if ! chown -R coast:coast -- "$data_dir/secrets" 2>/dev/null; then ownership_supported=false; fi

  secure_mode "$data_dir" 755 'data directory'
  for path in "$data_dir/secrets" "$data_dir/artwork" "$data_dir/runtime"; do
    secure_mode "$path" 700 'private Coast directory'
    write_probe coast "$path" 'Coast data directory'
  done
  private_secret_tree "$data_dir/secrets"


}

prepare_postgres_storage() {
  local pg_data="$1" socket_dir="${2:-/var/run/postgresql}" expected_uid expected_gid actual_uid
  expected_uid="$(id -u postgres)" || storage_error 'the bundled PostgreSQL user is missing from the image.'
  expected_gid="$(id -g postgres)" || storage_error 'the bundled PostgreSQL group is missing from the image.'
  [[ ! -L "$pg_data" ]] || storage_error 'the PostgreSQL data directory must not be a symbolic link.'
  if ! mkdir -p -- "$pg_data" "$socket_dir"; then
    storage_error "bundled PostgreSQL cannot create its data or socket directory. Use a POSIX-compatible managed volume or set DATABASE_URL to an external PostgreSQL database."
  fi

  # Unlike Coast's files, PostgreSQL validates ownership itself. Writable
  # permissions alone are not enough to safely use PGDATA.
  if ! chown postgres:postgres -- "$pg_data" 2>/dev/null; then
    actual_uid="$(path_uid "$pg_data")" || actual_uid='unknown'
    [[ "$actual_uid" == "$expected_uid" ]] || storage_error "bundled PostgreSQL requires ownership of $pg_data by UID $expected_uid, but this mount does not permit it. Use a POSIX-compatible managed volume or set DATABASE_URL to an external PostgreSQL database."
  fi
  if ! chmod 700 -- "$pg_data" 2>/dev/null; then
    actual_uid="$(path_mode "$pg_data")" || actual_uid='unknown'
    [[ "$actual_uid" == 700 ]] || postgres_storage_error "bundled PostgreSQL cannot secure its data directory $pg_data (required mode 700; current mode $actual_uid)."
  fi
  actual_uid="$(path_uid "$pg_data")" || postgres_storage_error "cannot verify the owner of $pg_data."
  [[ "$actual_uid" == "$expected_uid" ]] || postgres_storage_error "bundled PostgreSQL data at $pg_data must be owned by UID $expected_uid."
  write_probe postgres "$pg_data" 'PostgreSQL data directory'

  # The installation lock is held by the entrypoint. Check a cluster file
  # because earlier images could change PGDATA's owner before failing to boot.
  if [[ -f "$pg_data/PG_VERSION" ]]; then
    local version_owner
    version_owner="$(stat -c '%u:%g' -- "$pg_data/PG_VERSION")" ||
      postgres_storage_error "cannot verify the owner of $pg_data/PG_VERSION."
    if [[ "$version_owner" != "$expected_uid:$expected_gid" ]]; then
      local linked_path
      linked_path="$(find "$pg_data" -xdev -type l -print -quit)" ||
        postgres_storage_error "cannot inspect $pg_data for linked files."
      [[ -z "$linked_path" ]] ||
        storage_error 'bundled PostgreSQL ownership repair requires cluster files on the managed volume without symbolic links.'

      # Change PG_VERSION last so an interrupted repair is retried on restart.
      if ! find "$pg_data" -xdev ! -path "$pg_data/PG_VERSION" \
          \( ! -uid "$expected_uid" -o ! -gid "$expected_gid" \) \
          -exec chown -h postgres:postgres -- {} + ||
        ! chown -h postgres:postgres -- "$pg_data/PG_VERSION"; then
        postgres_storage_error "cannot update bundled PostgreSQL cluster ownership at $pg_data."
      fi
    fi
  fi

  if ! chown postgres:postgres -- "$socket_dir" 2>/dev/null; then
    actual_uid="$(path_uid "$socket_dir")" || actual_uid='unknown'
    [[ "$actual_uid" == "$expected_uid" ]] || storage_error "bundled PostgreSQL cannot own its socket directory $socket_dir. Use a POSIX-compatible managed volume or set DATABASE_URL to an external PostgreSQL database."
  fi
  write_probe postgres "$socket_dir" 'PostgreSQL socket directory'
}

# Hold this descriptor for the entire supervisor/maintenance lifetime. All
# containers using the installation must mount the same data directory.
lock_coast_storage() {
  exec 9> "$1/.postgres-maintenance.lock"
  flock -n 9 || storage_error 'this data directory is already in use by Coast or PostgreSQL maintenance. Stop the other container first.'
}

postgres_recovery_mount() {
  local directory="$1" entries
  [[ -d "$directory/lost+found" && ! -L "$directory/lost+found" ]] || return 1
  entries="$(find "$directory/lost+found" -mindepth 1 -print -quit)" || return 1
  [[ -z "$entries" ]] || return 1
  entries="$(find "$directory" -mindepth 1 -maxdepth 1 ! -name lost+found -print -quit)" || return 1
  [[ -z "$entries" ]]
}

bundled_postgres_directory() {
  # Upgraded installations keep both majors on the original database volume.
  # A legacy/fresh cluster may still occupy the volume root.
  if [[ -f "$1/postgres/19/PG_VERSION" && ! -e "$1/postgres/PG_VERSION" ]]; then
    printf '%s/postgres/19\n' "$1"
  elif [[ -f "$1/postgres/17/PG_VERSION" && ! -e "$1/postgres/PG_VERSION" ]]; then
    printf '%s/postgres/17\n' "$1"
  elif postgres_recovery_mount "$1/postgres"; then
    printf '%s/postgres/19\n' "$1"
  else
    printf '%s/postgres\n' "$1"
  fi
}

check_bundled_postgres_version() {
  local data_dir="$1" version pg_data
  [[ ! -L "$data_dir/postgres" ]] || storage_error 'the PostgreSQL data directory must not be a symbolic link.'
  if [[ -e "$data_dir/postgres-upgrade/in-progress" || -e "$data_dir/postgres-upgrade-19/in-progress" ]]; then
    storage_error 'PostgreSQL upgrade is incomplete. See docs/postgresql-19.md for recovery; startup will not initialise or select a cluster.'
  fi
  pg_data="$(bundled_postgres_directory "$data_dir")"
  [[ ! -L "$pg_data" ]] || storage_error 'the PostgreSQL data directory must not be a symbolic link.'
  if [[ -f "$pg_data/PG_VERSION" ]]; then
    version="$(cat "$pg_data/PG_VERSION")"
    case "$version" in
      19 | 17) ;;
      15) ;; # The supervisor upgrades this stopped cluster before app startup.
      *) storage_error "unsupported bundled PostgreSQL major $version; this image runs PostgreSQL 19. Restore the matching image or migrate explicitly.";;
    esac
  elif [[ -e "$data_dir/postgres-15" || -e "$data_dir/postgres-upgrade" || -e "$data_dir/postgres-upgrade-19" ]]; then
    storage_error 'bundled PostgreSQL data is missing during an upgrade. See docs/postgresql-19.md; refusing to initialise an empty database.'
  elif [[ -d "$pg_data" && -n "$(find "$pg_data" -mindepth 1 -print -quit)" ]]; then
    storage_error 'existing PostgreSQL files have no PG_VERSION; restore the original cluster metadata. Refusing to initialise a replacement database.'
  fi
}
