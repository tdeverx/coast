export const designs={
  front:{box:'Box office',marquee:'Marquee lights',projection:'Projection marks'},
  back:{club:'Club register',ledger:'Guest ledger',playbill:'Theatre playbill'}
};
export const layers={
  front:{stock:'Paper stock',feature:'Backdrop artwork',logo:'Logo',trim:'Trim',lettering:'Lettering'},
  back:{stock:'Paper stock',feature:'Admission stamp',trim:'Trim',lettering:'Lettering'}
};

export function ticketStyles(){
  const layerSettings=(finish,relief='flat',depth=.25)=>({finish,relief,depth});
  return {
    front:{design:'box',settings:{
      stock:layerSettings('satin'),feature:layerSettings('matte'),logo:layerSettings('glossy','raised',.10),
      trim:layerSettings('glossy'),lettering:layerSettings('glossy')
    }},
    back:{design:'ledger',settings:{
      stock:layerSettings('matte'),feature:layerSettings('matte'),
      trim:layerSettings('matte'),lettering:layerSettings('matte')
    }}
  };
}
