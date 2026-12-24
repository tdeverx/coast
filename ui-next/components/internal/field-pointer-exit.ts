// Keep pointer feedback until departure. Keyboard and AT focus is never blurred.
export function commitFieldPointer(target:Element, pointer?:boolean) {
  target.closest('[data-field-row]')?.dispatchEvent(new CustomEvent('coast:field-commit',{detail:pointer}));
}

export function fieldPointerExit(row:HTMLElement, enabled=true) {
  let pointer=false, committed=false, frame=0;
  const cancel=()=>{if(frame)cancelAnimationFrame(frame);frame=0;};
  const reset=()=>{cancel();pointer=false;committed=false;};
  const pointerDown=()=>{reset();pointer=enabled;};
  const pointerLeave=()=>{
    if(!enabled||!pointer||!committed)return;
    cancel();
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!pointer||!committed||row.matches(':hover'))return;
      committed=false;
      const focus=row.ownerDocument.activeElement;
      if(focus instanceof HTMLElement&&row.contains(focus))focus.blur();
    });
  };
  const commit=(event:Event)=>{
    if(!enabled)return;
    const modality=(event as CustomEvent<boolean|undefined>).detail;
    if(modality===false){reset();return;}
    if(modality===true)pointer=true;
    if(!pointer)return;
    committed=true;
    if(!row.matches(':hover'))pointerLeave();
  };
  row.addEventListener('pointerdown',pointerDown,true);
  row.addEventListener('pointerleave',pointerLeave);
  row.addEventListener('keydown',reset,true);
  row.addEventListener('coast:field-commit',commit);
  return {
    update(active=true){if(active!==enabled){enabled=active;reset();}},
    destroy(){
      reset();
      row.removeEventListener('pointerdown',pointerDown,true);
      row.removeEventListener('pointerleave',pointerLeave);
      row.removeEventListener('keydown',reset,true);
      row.removeEventListener('coast:field-commit',commit);
    }
  };
}
