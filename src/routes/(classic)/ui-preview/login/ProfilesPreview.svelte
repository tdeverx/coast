<script lang="ts">
  import ProfilePicker from '#lib/auth/ui/ProfilePicker.svelte';
  import type { ProfileManagerActions } from '#lib/auth/home-profile.js';
  import { initialProfiles, libraries, ownerId, previewMemberPassword, previewMembers, previewOwnerPin, type Profile } from './profile-fixtures';

  let { onreturn, background = $bindable() }: { onreturn: () => void; background?: string } = $props();
  let profiles = $state(initialProfiles());
  const pins = new Map<string, string>();

  function save(profile: Profile) {
    profiles = profiles.some(existing => existing.id === profile.id)
      ? profiles.map(existing => existing.id === profile.id ? profile : existing)
      : [...profiles, profile];
  }

  const actions: ProfileManagerActions = {
    save,
    verifyMember(username, password) {
      const account = previewMembers.find(candidate => candidate.username === username.trim().toLowerCase());
      if (!account || password !== previewMemberPassword) throw new Error('Use the sample Coast account to preview linking.');
      if (profiles.some(profile => profile.linkedAccount?.username === account.username)) throw new Error('This Coast account is already linked.');
      return {...account, proof:account.username};
    },
    linkMember(member, pin) {
      const id = 'member-' + member.username;
      if (pin) pins.set(id,pin);
      save({id,name:member.name,artwork:member.artwork,locked:!!pin,libraries:[],maximumRating:'none',hideUnrated:false,
        linkedAccount:{username:member.username}});
    },
    unlink(id) {
      pins.delete(id);
      profiles = profiles.filter(profile => profile.id !== id);
    },
    promote(profile) {
      save({...profile,promotion:profile.promotion === 'pending' ? 'independent' : 'pending'});
    },
  };
</script>

<ProfilePicker {profiles} {libraries} {ownerId} {actions} {onreturn} bind:background pickerUrl="?profiles=choose" returnUrl="?profiles=sign-in"
  previewPin={previewOwnerPin} previewPassword={previewMemberPassword} onchoose={(id,pin) => pin === (pins.get(id) ?? previewOwnerPin)} />
