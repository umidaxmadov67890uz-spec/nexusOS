import{c as t,j as r,q as d,g as l,w as h,x as u,y as x,z as m,F as f}from"./index-Cj0cvhJ3.js";/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["path",{d:"M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4",key:"1pf5j1"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"m5 12-3 3 3 3",key:"oke12k"}],["path",{d:"m9 18 3-3-3-3",key:"112psh"}]],p=t("FileCode2",k);/**
 * @license lucide-react v0.475.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M8 13h2",key:"yr2amv"}],["path",{d:"M14 13h2",key:"un5t4a"}],["path",{d:"M8 17h2",key:"2yhykz"}],["path",{d:"M14 17h2",key:"10kma7"}]],b=t("FileSpreadsheet",y);function F({node:n,size:a="md"}){const o=a==="sm"?{box:"h-7 w-7 rounded-lg",icon:15}:a==="lg"?{box:"h-14 w-14 rounded-2xl",icon:28}:{box:"h-11 w-11 rounded-xl",icon:22};if(n.kind==="folder")return r.jsx("span",{"aria-hidden":"true",className:`inline-flex shrink-0 items-center justify-center shadow-sm ${o.box}`,style:{background:"linear-gradient(155deg, #3b82f6, #2563eb)",color:"#ffffff"},children:r.jsx(d,{size:o.icon})});const e=n.extension.toLowerCase(),s=l(n),{Icon:c,color:i}=(()=>{if(e==="json"||e==="html"||e==="xml"||e==="yaml"||e==="yml")return{Icon:p,color:"#8b5cf6"};if(e==="csv")return{Icon:b,color:"#16a34a"};switch(s){case"markdown":case"text":return{Icon:f,color:"#d97706"};case"image":case"svg":return{Icon:m,color:"#0284c7"};case"audio":return{Icon:x,color:"#059669"};case"video":return{Icon:u,color:"#7c3aed"};default:return{Icon:h,color:"#64748b"}}})();return r.jsx("span",{"aria-hidden":"true",className:`inline-flex shrink-0 items-center justify-center border shadow-xs ${o.box}`,style:{backgroundColor:"var(--nx-bg-window)",borderColor:"var(--nx-border-subtle)",color:i},children:r.jsx(c,{size:o.icon})})}export{F};
