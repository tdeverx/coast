export const menuType=page=>page.getByRole('group',{name:'Menu type',exact:true});
export const menuManifest=page=>page.locator('#compare iframe').evaluate(el=>el.contentWindow.coastMenuInventory);
export async function pickMenu(page,id){
  const manifest=await menuManifest(page);
  const example=manifest.examples.find(item=>item.id===id);
  if(!example)throw Error('Missing menu example '+id);
  await menuType(page).getByRole('button',{name:example.group,exact:true}).click();
  if(manifest.examples.filter(item=>item.group===example.group).length>1)
    await page.locator(`[data-menu-inventory-target="${id}"]`).click();
}
