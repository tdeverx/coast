<script lang="ts">
  import Button from '#lib/ui/components/Button.svelte';
  import type { IconName } from '#lib/ui/components/Icon.svelte';

  type IconContent = { icon: IconName; label: string; text?: never };
  type TextContent = { text: string; icon?: IconName; label?: never };
  type Variant =
    | { actionSize?: 'badge'; finish?: 'glass' | 'clear'; contentSpec: IconContent | TextContent }
    | { actionSize: 'small' | 'regular'; finish?: 'glass' | 'clear'; contentSpec: IconContent | TextContent }
    | { actionSize: 'large'; finish?: 'glass' | 'clear'; contentSpec: IconContent };
  type Click = (event: MouseEvent) => void;
  type Behaviour =
    | { static: true; busy?: false; busyIcon?: never; busyLabel?: never; href?: never; onclick?: never; active?: never; activeIcon?: never; activeLabel?: never; activeMode?: never; disclosureMotion?: never; popup?: never; controls?: never; type?: never; form?: never }
    | { static?: false; href: string; onclick?: Click; active?: never; activeIcon?: never; activeLabel?: never; activeMode?: never; disclosureMotion?: never; popup?: never; controls?: never; type?: never; form?: never }
    | ({ static?: false; href?: never; onclick?: Click; activeIcon?: IconName; disclosureMotion?: never; popup?: never; controls?: never; type?: 'button' | 'submit'; form?: string }
        & ({ activeMode?: never; active?: boolean; activeLabel?: never } | { activeMode: 'action'; active: boolean; activeLabel?: string }))
    | ({ static?: false; href?: never; onclick?: Click; active: boolean; disclosureMotion?: 'turn'; activeIcon?: IconName; activeLabel?: string; activeMode?: never; type?: never; form?: never }
        & ({ popup: 'dialog' | 'menu'; controls?: string } | { popup?: never; controls: string }));
  type Props = Variant & Behaviour & {
    iconShape?: 'pill' | 'circle'; feedback?: 'hover' | 'none';
    busy?: boolean; busyColor?: string; busyIcon?: IconName; busyLabel?: string; disabled?: boolean; id?: string; title?: string; describedBy?: string;
    intent?: 'default' | 'destructive';
  };

  // No rest props or snippets. Unknown properties cannot reach the DOM even in JS.
  const props: Props = $props();
  const disclosure = $derived(!!(props.popup || props.controls));
  const action = $derived(props.activeMode === 'action');
  const content = $derived.by((): IconContent | TextContent => {
    const base = props.contentSpec;
    const icon = (props.busy ? props.busyIcon : undefined)
      ?? (props.active ? props.activeIcon : undefined) ?? base.icon;
    const label = (props.busy ? props.busyLabel?.trim() : undefined)
      || (props.active && (action || disclosure) ? props.activeLabel?.trim() : undefined);
    return base.text !== undefined
      ? { text: label || base.text, icon }
      : { icon: icon ?? base.icon, label: label || base.label };
  });
</script>

<Button contentSpec={content} actionSize={props.actionSize ?? 'badge'} finish={props.finish}
  iconShape={props.iconShape} ownedButton
  feedback={props.feedback} busy={props.busy} busyColor={props.busyColor}
  static={props.static} disabled={props.disabled} onclick={props.onclick}
  href={props.href} id={props.id} type={props.type} form={props.form}
  title={props.title} describedBy={props.describedBy} pressed={disclosure || action ? undefined : props.active}
  actionActive={action && props.active} popup={props.popup}
  expanded={disclosure ? props.active : undefined} disclosureMotion={disclosure ? props.disclosureMotion : undefined} controls={props.controls} danger={props.intent === 'destructive'} />
