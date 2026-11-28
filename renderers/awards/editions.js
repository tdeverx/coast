// The first entry for each form is its starting edition.
export const coinMetals = {
  brass: {name:'Brass',color:0xc9a16b,roughness:.34},
  silver: {name:'Silver',color:0xdce3e9,roughness:.25},
  bronze: {name:'Bronze',color:0xa36340,roughness:.46},
  gold: {name:'Gold',color:0xf2c254,roughness:.23},
  nickel: {name:'Black nickel',color:0x636672,roughness:.30},
  copper: {name:'Copper',color:0xd68e65,roughness:.37},
  roseGold: {name:'Rose gold',color:0xe5ada3,roughness:.24},
  pewter: {name:'Pewter',color:0xaaa79d,roughness:.48},
  bluedSteel: {name:'Blued steel',color:0x475d7c,roughness:.31},
  violetTitanium: {name:'Violet anodised titanium',color:0x9982bc,roughness:.29},
  tealNiobium: {name:'Teal anodised niobium',color:0x478f90,roughness:.28},
  electrum: {name:'Electrum',color:0xe4d59c,roughness:.26},
  blackRhodium: {name:'Black rhodium',color:0x39383d,roughness:.18},
  meteorite: {name:'Meteorite iron',color:0x989797,roughness:.38,etched:true}
};

export const ticketStocks = {
  matinee:{name:'Matinée',paper:'#e7d8b2',ink:'#302820',achievement:'FIRST WATCH'},
  premiere:{name:'Premiere',paper:'#191c23',ink:'#ead39b',achievement:'MILESTONE'},
  newsprint:{name:'Newsprint',paper:'#d6c5a3',ink:'#362f26',achievement:'DOUBLE FEATURE'},
  security:{name:'Blue security stock',caption:'Festival',paper:'#b8d9d8',ink:'#174053',achievement:'FESTIVAL PASS'},
  rose:{name:'Rose linen',caption:'Encore',paper:'#dbaca9',ink:'#512d3e',achievement:'RETURN VISIT'}
};

export const stampIssues = {
  engraved:{name:'Engraved definitive'},airmail:{name:'Airmail'},commemorative:{name:'Commemorative foil'}
};

export const arcadeStocks = {
  cherry:{name:'Cherry red',paper:'#d65750',ink:'#392325'},
  lemon:{name:'Lemon yellow',paper:'#ead05c',ink:'#3c3629'},
  mint:{name:'Mint green',paper:'#78bd9c',ink:'#233e39'}
};

export const editions = {coin:coinMetals,ticket:ticketStocks,stamp:stampIssues,weekly:ticketStocks,arcade:arcadeStocks};
