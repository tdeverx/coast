// Die lines use print coordinates, shared by the cut paper and its reverse keyline.
export const ticketShapes={
  splice:{name:'Spliced film',width:1616},
  slate:{name:'Clapperboard',width:1040,height:790,window:[34,140,972,348],tearY:552},
  badge:{name:'Festival badge',width:660,height:1032,window:[32,158,596,490],tearY:714},
  classic:{name:'Classic scallop',width:1440}
};

export function traceTicket(path,shape,w,h,stub){
  if(shape==='badge'||shape==='slate'){
    const seam=h-ticketShapes[shape].tearY;
    path.moveTo(20,0);path.lineTo(w-20,0);path.lineTo(w,20);path.lineTo(w,seam-12);
    path.lineTo(w-16,seam);path.lineTo(w,seam+12);
    if(shape==='badge'){
      path.lineTo(w,h-106);path.lineTo(w-106,h);path.lineTo(106,h);path.lineTo(0,h-106);
    }else{
      path.lineTo(w,h-85);path.lineTo(w-36,h-85);path.lineTo(w-4,h);
      path.lineTo(19,h-24);path.lineTo(0,h-48);
    }
    path.lineTo(0,seam+12);path.lineTo(16,seam);path.lineTo(0,seam-12);path.lineTo(0,20);
  }else if(shape==='splice'){
    path.moveTo(18,0);path.lineTo(w-18,0);path.lineTo(w,18);path.lineTo(w,h-18);
    path.lineTo(w-18,h);path.lineTo(18,h);path.lineTo(0,h-18);path.lineTo(0,18);
  }else{
    path.moveTo(0,0);path.lineTo(stub-17,0);path.quadraticCurveTo(stub,32,stub+17,0);path.lineTo(w,0);
    for(let i=0;i<8;i++){
      const y=i*h/8;path.lineTo(w,y+21);path.quadraticCurveTo(w-27,y+40,w,y+59);
    }
    path.lineTo(w,h);path.lineTo(stub+17,h);path.quadraticCurveTo(stub,h-32,stub-17,h);path.lineTo(0,h);
    for(let i=8;i>0;i--){
      const y=i*h/8;path.lineTo(0,y-21);path.quadraticCurveTo(27,y-40,0,y-59);
    }
  }
  path.closePath();
}
