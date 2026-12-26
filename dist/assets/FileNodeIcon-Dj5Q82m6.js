import{c as o,j as r,o as d,g as h,p as l,q as y,w as x,x as k,F as p}from"./index-D5XY7efG.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const u=[["path",{d:"M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4",key:"1pf5j1"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"m5 12-3 3 3 3",key:"oke12k"}],["path",{d:"m9 18 3-3-3-3",key:"112psh"}]],m=o("FileCode2",u);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M8 13h2",key:"yr2amv"}],["path",{d:"M14 13h2",key:"un5t4a"}],["path",{d:"M8 17h2",key:"2yhykz"}],["path",{d:"M14 17h2",key:"10kma7"}]],b=o("FileSpreadsheet",f);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["rect",{width:"7",height:"7",x:"3",y:"3",rx:"1",key:"1g98yp"}],["rect",{width:"7",height:"7",x:"14",y:"3",rx:"1",key:"6d4xhi"}],["rect",{width:"7",height:"7",x:"14",y:"14",rx:"1",key:"nxv5o0"}],["rect",{width:"7",height:"7",x:"3",y:"14",rx:"1",key:"1bb6yr"}]],j=o("LayoutGrid",g);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["path",{d:"M3 12h.01",key:"nlz23k"}],["path",{d:"M3 18h.01",key:"1tta3j"}],["path",{d:"M3 6h.01",key:"1rqtza"}],["path",{d:"M8 12h13",key:"1za7za"}],["path",{d:"M8 18h13",key:"1lx6n3"}],["path",{d:"M8 6h13",key:"ik3vkj"}]],F=o("List",w);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=[["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}],["path",{d:"m21 21-4.3-4.3",key:"1qie3q"}]],I=o("Search",v);function _({node:a,size:n="md"}){const t=n==="sm"?{box:"h-7 w-7 rounded-lg",icon:15}:n==="lg"?{box:"h-14 w-14 rounded-2xl",icon:28}:{box:"h-11 w-11 rounded-xl",icon:22};if(a.kind==="folder")return r.jsx("span",{"aria-hidden":"true",className:`inline-flex shrink-0 items-center justify-center shadow-sm ${t.box}`,style:{background:"linear-gradient(155deg, #3b82f6, #2563eb)",color:"#ffffff"},children:r.jsx(d,{size:t.icon})});const e=a.extension.toLowerCase(),c=h(a),{Icon:i,color:s}=(()=>{if(e==="json"||e==="html"||e==="xml"||e==="yaml"||e==="yml")return{Icon:m,color:"#8b5cf6"};if(e==="csv")return{Icon:b,color:"#16a34a"};switch(c){case"markdown":case"text":return{Icon:p,color:"#d97706"};case"image":case"svg":return{Icon:k,color:"#0284c7"};case"audio":return{Icon:x,color:"#059669"};case"video":return{Icon:y,color:"#7c3aed"};default:return{Icon:l,color:"#64748b"}}})();return r.jsx("span",{"aria-hidden":"true",className:`inline-flex shrink-0 items-center justify-center border shadow-xs ${t.box}`,style:{backgroundColor:"var(--nx-bg-window)",borderColor:"var(--nx-border-subtle)",color:s},children:r.jsx(i,{size:t.icon})})}export{_ as F,j as L,I as S,F as a};
