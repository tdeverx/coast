<script lang="ts">
 import ProfileArtworkPicker from '#lib/auth/ui/ProfileArtworkPicker.svelte';
 import MediaCard from './MediaCard.svelte';
 import Button from './Button.svelte';
 import {message} from '#lib/ui/client.js';
 import {useClient, reportFailure } from '#lib/ui/client-context.js';
 const {fetch:requestAvatar}=useClient();
 let {avatar=$bindable(null),reading=$bindable(false),name,disabled=false,choices=[],scrollRoot,onselect}:{avatar?:string|null;reading?:boolean;name:string;disabled?:boolean;choices?:{id:string;provider:string;name:string}[];scrollRoot?:HTMLDivElement;onselect?:()=>void}=$props();
 let error=$state('');
 let uploadInput = $state<HTMLInputElement>();
 const iconChoices=$derived(choices),busy=$derived(disabled);
 let avatarVersion=0;
 let providerRequest:AbortController|undefined;
 let fileReader:FileReader|undefined;
 type AvatarImage={image:HTMLImageElement;url:string;released:boolean};
 let pendingImage:AvatarImage|undefined;
 const providerKey=$derived(`${name}:${choices.map(choice=>choice.id).join(',')}`);
 function releaseImage(resource:AvatarImage|undefined){if(!resource||resource.released)return;resource.released=true;resource.image.removeAttribute('src');URL.revokeObjectURL(resource.url);if(pendingImage===resource)pendingImage=undefined;}
 function cancelRead(){avatarVersion++;providerRequest?.abort();providerRequest=undefined;fileReader?.abort();fileReader=undefined;releaseImage(pendingImage);reading=false;}
 function beginRead(){cancelRead();error='';reading=true;return avatarVersion;}
 $effect(()=>{if(providerKey)return cancelRead;});
  async function selectAvatar(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    await prepareAvatar(file,beginRead());
  }
  async function prepareAvatar(file:Blob,version:number){
    let resource:AvatarImage|undefined;
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      )
        throw new Error('Choose a PNG, JPEG, WebP or GIF smaller than 5 MB.');
      const image = new Image();
      resource={image,url:URL.createObjectURL(file),released:false};pendingImage=resource;
      image.src = resource.url;
      await image.decode();
      if(version!==avatarVersion)return;
      if (file.type === 'image/gif') {
        releaseImage(resource);
        const result = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          fileReader=reader;
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Your browser could not read this GIF.'));
          reader.onabort = () => reject(new DOMException('Avatar reading cancelled.','AbortError'));
          reader.readAsDataURL(file);
        });
        if (version === avatarVersion) { avatar = result; onselect?.(); }
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Your browser could not prepare this image.');
      const edge = Math.min(image.naturalWidth, image.naturalHeight);
      context.drawImage(
        image,
        (image.naturalWidth - edge) / 2,
        (image.naturalHeight - edge) / 2,
        edge,
        edge,
        0,
        0,
        256,
        256
      );
      const result = canvas.toDataURL('image/webp', 0.85);
      if (result.length > 220000) throw new Error('Choose a smaller image.');
      if (version === avatarVersion) { avatar = result; onselect?.(); }
    } catch (e) {
      if(version===avatarVersion)error = message(e);
    } finally {
      releaseImage(resource);
      if (version === avatarVersion){reading = false;fileReader=undefined;}
    }
  }
  async function selectProvider(id:string){
    const version=beginRead(),controller=new AbortController();providerRequest=controller;
    try{
      const response=await requestAvatar(`/api/v1/profile/avatars/${id}`,{signal:controller.signal});
      if(!response.ok){const result=await response.json().catch(()=>null);throw Error(result?.error??'The service icon could not be imported.');}
      const image=await response.blob();
      if(version!==avatarVersion||controller.signal.aborted)return;
      await prepareAvatar(image,version);
    }catch(cause){if(version===avatarVersion&&!controller.signal.aborted)error=message(cause);}finally{if(version===avatarVersion)reading=false;if(providerRequest===controller)providerRequest=undefined;}
  }
  const choiceLabel=(choice:(typeof choices)[number])=>`${choice.provider==='jellyfin'?'Jellyfin':'Trakt'}${choices.filter(other=>other.provider===choice.provider).length>1?` · ${choice.name}`:''}`;
  function chooseImage() {
    if (!uploadInput || busy || reading) return;
    uploadInput.value = '';
    uploadInput.click();
  }
  reportFailure(()=>error);
</script>

{#snippet imageMenu()}
  <Button item icon="upload" onclick={chooseImage}>Upload a file</Button>
  <Button menu label="Use from" icon="image">
    {#each iconChoices as choice (choice.id)}
      <Button item icon={choice.provider === 'jellyfin' ? 'jellyfin' : 'trakt'} onclick={() => void selectProvider(choice.id)}>{choiceLabel(choice)}</Button>
    {/each}
  </Button>
{/snippet}

<div class="settings-portrait">
  <MediaCard item={{ id: 'portrait', kind: 'person', title: name, poster: avatar, href: null }} shape="circle"
    personalise={false} metric="none" showCaption={false} showArtworkMenu={false} showPrimaryAction={!busy && !reading}
    primaryMenu={iconChoices.length ? imageMenu : undefined} primaryMenuLabel="Change image" primaryMenuIcon="image"
    onopen={iconChoices.length ? undefined : chooseImage} onprimaryaction={iconChoices.length ? undefined : chooseImage}
    primaryActionLabel={iconChoices.length ? undefined : 'Upload image'} primaryActionIcon="image" />
  <span class="settings-portrait-name">{name}</span>
  <p class="sr-only" role="status">{reading ? 'Preparing image…' : avatar ? 'Current image' : 'No image'}</p>
  <input hidden aria-label="Avatar file" type="file" bind:this={uploadInput}
    accept="image/png,image/jpeg,image/webp,image/gif" onchange={selectAvatar} disabled={busy || reading} />
</div>
<ProfileArtworkPicker current={avatar} {scrollRoot} onselect={image => { cancelRead(); avatar = image; onselect?.(); }} />
