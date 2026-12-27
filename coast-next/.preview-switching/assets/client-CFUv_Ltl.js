import{d as e,x as t}from"./index-BvpM5HI0.js";var n=`(function(){function e(e){let t=e.rect,n=Math.max(e.magnify,.05),r=n<1?(1/n-1)*Math.max(t.width,t.height)*.5:0,i=Math.min(t.width,t.height),a=e.expansion??e.lift,o=0;return e.role===\`body\`&&(o=Math.max(60,.25*i)),e.role===\`thumb\`&&(o=Math.abs(50-41*a)*e.lift),e.role===\`lens\`&&(o=e.selectionLens?(9*Math.abs(a)+i/19)*e.lift:.101*i*e.lift),4+r+o}function t(e){let t=Math.min(1.5,Math.max(.25,Math.min(e.rect.width,e.rect.height)/84));return(e.role===\`slider\`||e.role===\`thumb\`?46:33)*t}function n(e,t){return e===t||!!e&&!!t&&e.evenOdd===t.evenOdd&&e.points.length===t.points.length&&e.points.every((e,n)=>e===t.points[n])}function r(e,t){return e===t||!!e&&!!t&&e.axis.every((e,n)=>e===t.axis[n])&&e.stops.length===t.stops.length&&e.stops.every((e,n)=>e===t.stops[n])}let i=[\`top\`,\`bottom\`,\`left\`,\`right\`],a=[1,1,1,1];function o(e){let t=e.reflectionFrost??0;return t<.5?0:i.some(t=>{let n=e.reflectionEdges?.[t]??a;return n[0]>0||n[1]>0})?t:0}let s=/* @__PURE__ */ new WeakMap;function c(e){let t=s.get(e);return t||(t=new u(e),s.set(e,t)),t}function l(e){s.delete(e)}var u=class{gl;program;draw;read;unit=-1;textures=[];blending;blendSet=!1;clipping;view=[-1,-1,-1,-1];clip=[-1,-1,-1,-1];color=[-1,-1,-1,-1];constructor(e){this.gl=e}values=/* @__PURE__ */ new WeakMap;changed(e,t,n=0,r=0,i=0){if(!e)return!1;let a=this.values.get(e);return a?d(a,t,n,r,i):(this.values.set(e,[t,n,r,i]),!0)}uniform1i(e,t){this.changed(e,t)&&this.gl.uniform1i(e,t)}uniform1f(e,t){this.changed(e,t)&&this.gl.uniform1f(e,t)}uniform2f(e,t,n){this.changed(e,t,n)&&this.gl.uniform2f(e,t,n)}uniform3f(e,t,n,r){this.changed(e,t,n,r)&&this.gl.uniform3f(e,t,n,r)}uniform4f(e,t,n,r,i){this.changed(e,t,n,r,i)&&this.gl.uniform4f(e,t,n,r,i)}use(e){this.program!==e&&(this.gl.useProgram(e),this.program=e)}framebuffer(e){this.draw!==e&&(this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,e),this.draw=this.read=e)}readFrom(e){this.read!==e&&(this.gl.bindFramebuffer(this.gl.READ_FRAMEBUFFER,e),this.read=e)}texture(e,t,n=!1){let r=this.gl,i=this.textures[e]===t;(!i||n)&&(this.unit!==e&&(r.activeTexture(r.TEXTURE0+e),this.unit=e),i||(r.bindTexture(r.TEXTURE_2D,t),this.textures[e]=t))}blend(e){if(this.blending===e)return;let t=this.gl;e?(t.enable(t.BLEND),this.blendSet||t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA),this.blendSet=!0):t.disable(t.BLEND),this.blending=e}viewport(e,t,n,r){d(this.view,e,t,n,r)&&this.gl.viewport(e,t,n,r)}scissor(e,t,n,r){this.clipping||this.gl.enable(this.gl.SCISSOR_TEST),this.clipping=!0,d(this.clip,e,t,n,r)&&this.gl.scissor(e,t,n,r)}unclip(){this.clipping!==!1&&this.gl.disable(this.gl.SCISSOR_TEST),this.clipping=!1}clear(e,t,n,r){d(this.color,e,t,n,r)&&this.gl.clearColor(e,t,n,r),this.gl.clear(this.gl.COLOR_BUFFER_BIT)}};function d(e,t,n,r,i){return Object.is(e[0],t)&&Object.is(e[1],n)&&Object.is(e[2],r)&&Object.is(e[3],i)?!1:(e[0]=t,e[1]=n,e[2]=r,e[3]=i,!0)}function f(e,t,n,r){let i=e.createProgram(),a=e.createShader(e.VERTEX_SHADER),o=e.createShader(e.FRAGMENT_SHADER);if(!a||!o)throw a&&e.deleteShader(a),o&&e.deleteShader(o),e.deleteProgram(i),Error(\`Could not create the \${t} shader\`);return e.shaderSource(a,n),e.compileShader(a),e.shaderSource(o,r),e.compileShader(o),e.attachShader(i,a),e.attachShader(i,o),e.linkProgram(i),{name:t,program:i,vs:a,fs:o}}function p(e,t){let{name:n,program:r,vs:i,fs:a}=t;if(!e.getProgramParameter(r,e.LINK_STATUS)&&!e.isContextLost()){let t=!e.getShaderParameter(i,e.COMPILE_STATUS),o=!e.getShaderParameter(a,e.COMPILE_STATUS),s=t?e.getShaderInfoLog(i)??\`\`:\`\`,c=o?e.getShaderInfoLog(a)??\`\`:\`\`,l=e.getProgramInfoLog(r)??\`\`;throw e.deleteShader(i),e.deleteShader(a),e.deleteProgram(r),Error(t?\`The \${n} vertex shader did not compile: \${s}\`:o?\`The \${n} fragment shader did not compile: \${c}\`:\`The \${n} shader did not link: \${l}\`)}return e.deleteShader(i),e.deleteShader(a),r}function m(e){let t=e.getExtension(\`KHR_parallel_shader_compile\`);return t?t.COMPLETION_STATUS_KHR??37297:null}function h(e,t,n){return n===null||e.getProgramParameter(t.program,n)!==!1}function g(e,t){t&&(e.deleteShader(t.vs),e.deleteShader(t.fs),e.deleteProgram(t.program))}function _(e,t,n,r){return p(e,f(e,t,n,r))}function v(e,t,n){let r={};for(let i of n)r[i]=e.getUniformLocation(t,i);return r}function y(e,t,n){let r=e.createTexture(),i=c(e);i.texture(0,r,!0),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,t,n),x(e,e.LINEAR);let a=e.createFramebuffer();return i.framebuffer(a),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,r,0),i.unclip(),i.clear(0,0,0,0),i.framebuffer(null),{texture:r,framebuffer:a,width:t,height:n}}function b(e,t){t&&(e.deleteTexture(t.texture),e.deleteFramebuffer(t.framebuffer))}function x(e,t){e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}var S=class{gl;unit;texture;width;height=0;constructor(e,t,n){this.gl=e,this.unit=n,this.width=t,this.texture=e.createTexture()}upload(e,t){let n=this.gl,r=Math.max(1,Math.ceil(t/this.width));if(c(n).texture(this.unit,this.texture,!0),r>this.height){let e=Math.max(1,this.height);for(;e<r;)e*=2;this.height=e,n.texImage2D(n.TEXTURE_2D,0,n.RGBA32F,this.width,e,0,n.RGBA,n.FLOAT,null),x(n,n.NEAREST)}if(n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!1),r===1){let r=Math.min(this.width,Math.max(1,t)),i=r*4,a=e.length>=i?e:w(e,i);n.texSubImage2D(n.TEXTURE_2D,0,0,0,r,1,n.RGBA,n.FLOAT,a,0)}else{let t=r*this.width*4,i=e.length>=t?e:w(e,t);n.texSubImage2D(n.TEXTURE_2D,0,0,0,this.width,r,n.RGBA,n.FLOAT,i,0)}}dispose(){this.gl.deleteTexture(this.texture)}};let C=/* @__PURE__ */ new Float32Array;function w(e,t){return C.length<t&&(C=new Float32Array(t)),C.set(e),C.fill(0,e.length,t),C}let T=[1024,2048,4096];var E=class{gl;entries=/* @__PURE__ */ new Map;pages=[];pageSize;maxSize;dead=0;generation=0;dropped=/* @__PURE__ */ new Set;straightSnapshots=null;straightProbe=null;premultiplier=null;constructor(e){this.gl=e,this.maxSize=e.getParameter(e.MAX_TEXTURE_SIZE),this.pageSize=Math.min(4096,this.maxSize),this.startStraightProbe()}get(e){return this.entries.get(e)?.placement??null}texture(e){return this.pages[e]?.texture??null}put(e,t,n=!1){let r=this.entries.get(e);if(r){let i=r.placement;if(r.image!==t&&r.image.close(),r.image=t,r.snapshot=n,i&&i.width===t.width&&i.height===t.height){this.upload(i,t,n);return}i&&this.free(i),r.placement=this.place(e,t,n)}else this.entries.set(e,{image:t,snapshot:n,placement:this.place(e,t,n)})}release(e){let t=this.entries.get(e);t&&(t.image.close(),t.placement&&this.free(t.placement),this.entries.delete(e),this.dropped.delete(e))}compact(){let e=0,t=1/0;for(let n of this.pages)n&&!n.dedicated&&(e+=n.width*n.height,t=Math.min(t,n.width*n.height));return e<=t||this.dead<e/2?!1:(this.repack(),!0)}restore(e){this.straightProbe=null,this.gl=e,this.maxSize=e.getParameter(e.MAX_TEXTURE_SIZE),this.pageSize=Math.min(4096,this.maxSize),this.pages=[],this.premultiplier=null,this.straightSnapshots===null&&this.startStraightProbe(),this.repack()}reset(){for(let e of this.pages)e&&this.gl.deleteTexture(e.texture);for(let e of this.entries.values())e.image.close();this.pages=[],this.entries.clear(),this.dropped.clear(),this.dead=0,this.generation+=1}dispose(){this.dropStraightProbe();for(let e of this.pages)e&&this.gl.deleteTexture(e.texture);this.premultiplier&&=(this.gl.deleteProgram(this.premultiplier.program),this.gl.deleteTexture(this.premultiplier.scratch),this.gl.deleteFramebuffer(this.premultiplier.framebuffer),null);for(let e of this.entries.values())e.image.close();this.pages=[],this.entries.clear()}place(e,t,n){let r=t.width,i=t.height;if(r===0||i===0)return null;let a=this.allocate(r,i);return!a&&this.dead>0&&(this.repack(e),a=this.allocate(r,i)),a?(this.upload(a,t,n),this.generation+=1,a):(this.dropped.add(e),null)}allocate(e,t){if(e>this.maxSize||t>this.maxSize)return null;if(e+1>this.pageSize||t+1>this.pageSize)return this.dedicate(e,t);for(let n=0;n<this.pages.length;n+=1){let r=this.pages[n];if(!r||r.dedicated)continue;let i=D(r,e+1,t+1);if(i)return{page:n,x:i[0],y:i[1],width:e,height:t,pageWidth:r.width,pageHeight:r.height}}let n=this.sharedPages();if(n>=6)return null;let r=T[Math.min(n,T.length-1)]??this.pageSize,i=Math.min(r,this.pageSize);for(;i<this.pageSize&&(e+1>i||t+1>i);)i*=2;i=Math.min(i,this.pageSize);let a=this.addPage(i,i,!1),o=this.pages[a],s=o?D(o,e+1,t+1):null;return!o||!s?null:{page:a,x:s[0],y:s[1],width:e,height:t,pageWidth:o.width,pageHeight:o.height}}dedicate(e,t){return{page:this.addPage(e,t,!0),x:0,y:0,width:e,height:t,pageWidth:e,pageHeight:t}}sharedPages(){return this.pages.filter(e=>e&&!e.dedicated).length}addPage(e,t,n){let r=this.gl,i=r.createTexture();c(r).texture(0,i,!0),r.texStorage2D(r.TEXTURE_2D,1,r.RGBA8,e,t),x(r,r.LINEAR);let a={texture:i,width:e,height:t,shelves:[],top:0,dedicated:n},o=this.pages.indexOf(null);return o>=0?(this.pages[o]=a,o):(this.pages.push(a),this.pages.length-1)}free(e){let t=this.pages[e.page];t&&(t.dedicated?(this.gl.deleteTexture(t.texture),this.pages[e.page]=null):this.dead+=(e.width+1)*(e.height+1))}repack(e){let t=this.gl;for(let e of this.pages)e&&t.deleteTexture(e.texture);this.pages=[],this.dead=0,this.generation+=1;let n=[...this.entries].filter(([t])=>t!==e).sort(([,e],[,t])=>t.image.height-e.image.height);for(let[e,t]of n){t.placement=null;let n=this.allocate(t.image.width,t.image.height);n?(this.dropped.delete(e),t.placement=n,this.upload(n,t.image,t.snapshot)):this.dropped.add(e)}let r=e===void 0?void 0:this.entries.get(e);r&&(r.placement=null)}upload(e,t,n){let r=this.gl,i=this.pages[e.page];if(!i)return;if(n&&this.straight()){this.premultiplied(i.texture,e,t);return}c(r).texture(0,i.texture,!0);let a=!(t instanceof ImageBitmap);a&&r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),r.texSubImage2D(r.TEXTURE_2D,0,e.x,e.y,r.RGBA,r.UNSIGNED_BYTE,t),a&&r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1)}startStraightProbe(){if(this.straightSnapshots!==null||this.straightProbe||typeof OffscreenCanvas>\`u\`)return;let e=this.gl;if(typeof e.getBufferSubData!=\`function\`||typeof e.fenceSync!=\`function\`)return;let t=new OffscreenCanvas(1,1),n=t.getContext(\`2d\`);if(!n)return;n.fillStyle=\`rgba(255, 255, 255, 0.1)\`,n.fillRect(0,0,1,1);let r=t.transferToImageBitmap(),i=e.createTexture(),a=e.createFramebuffer(),o=e.createBuffer();c(e).texture(0,i,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,r),c(e).framebuffer(a),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,o),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null);let s=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);e.flush(),c(e).framebuffer(null),e.deleteFramebuffer(a),e.deleteTexture(i),r.close(),this.straightProbe={buffer:o,sync:s}}dropStraightProbe(){let e=this.straightProbe;e&&(this.straightProbe=null,e.sync&&this.gl.deleteSync(e.sync),this.gl.deleteBuffer(e.buffer))}straight(){if(this.straightSnapshots!==null)return this.straightSnapshots;let e=this.gl,t=this.straightProbe;if(t){this.straightProbe=null;let n=/* @__PURE__ */ new Uint8Array(4);return e.bindBuffer(e.PIXEL_PACK_BUFFER,t.buffer),e.getBufferSubData(e.PIXEL_PACK_BUFFER,0,n),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),t.sync&&e.deleteSync(t.sync),e.deleteBuffer(t.buffer),this.straightSnapshots=(n[0]??0)>128,this.straightSnapshots}let n=!1;if(typeof OffscreenCanvas<\`u\`){let t=new OffscreenCanvas(1,1),r=t.getContext(\`2d\`);if(r){r.fillStyle=\`rgba(255, 255, 255, 0.1)\`,r.fillRect(0,0,1,1);let i=t.transferToImageBitmap(),a=e.createTexture(),o=e.createFramebuffer();c(e).texture(0,a,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,i),c(e).framebuffer(o),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,a,0);let s=/* @__PURE__ */ new Uint8Array(4);e.readPixels(0,0,1,1,e.RGBA,e.UNSIGNED_BYTE,s),n=(s[0]??0)>128,c(e).framebuffer(null),e.deleteFramebuffer(o),e.deleteTexture(a),i.close()}}return this.straightSnapshots=n,n}premultiplied(e,t,n){let r=this.gl;if(!this.premultiplier){let e=_(r,\`premultiply\`,\`#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}\`,\`#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uOrigin;
out vec4 color;
void main() {
  vec4 c = texelFetch(uImage, ivec2(gl_FragCoord.xy - uOrigin), 0);
  color = vec4(c.rgb * c.a, c.a);
}\`),t=r.createTexture(),n=r.createFramebuffer();if(!t||!n)return;c(r).texture(0,t,!0),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.NEAREST);let i=r.getUniformLocation(e,\`uImage\`);c(r).use(e),r.uniform1i(i,0),this.premultiplier={program:e,origin:r.getUniformLocation(e,\`uOrigin\`),scratch:t,framebuffer:n}}let{program:i,origin:a,scratch:o,framebuffer:s}=this.premultiplier;c(r).texture(0,o,!0),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,n),c(r).framebuffer(s),r.framebufferTexture2D(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,e,0);let l=c(r);l.viewport(t.x,t.y,t.width,t.height),l.unclip(),l.blend(!1),l.use(i),r.bindVertexArray(null),r.uniform2f(a,t.x,t.y),r.drawArrays(r.TRIANGLES,0,3),l.framebuffer(null)}};function D(e,t,n){let r=null;for(let i of e.shelves)i.height>=n&&i.height<=n*1.5+4&&i.x+t<=e.width&&(!r||i.height<r.height)&&(r=i);if(r){let e=[r.x,r.y];return r.x+=t,e}if(e.top+n>e.height||t>e.width)return null;let i={y:e.top,height:n,x:t};return e.shelves.push(i),e.top+=n,[0,i.y]}var O=class{gl;frames=[];finishedAt=-1/0;took=0;constructor(e){this.gl=e}add(e){let t=this.gl,n=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0);n&&(this.frames.push({sync:n,at:e}),t.flush())}ready(e){let t=this.count(e),n=this.frames[0];return t!==1||!n?t===0:e>=Math.max(n.at,this.finishedAt)+this.took-4}count(e){let t=this.gl,n=this.frames;n.length&&t.isContextLost()&&(n.length=0);for(let r=n[0];r&&!(e-r.at<200&&t.getSyncParameter(r.sync,t.SYNC_STATUS)!==t.SIGNALED);r=n[0])t.deleteSync(r.sync),n.shift(),this.took=e-Math.max(r.at,this.finishedAt),this.finishedAt=e;return n.length}clear(){for(let{sync:e}of this.frames)this.gl.deleteSync(e);this.frames.length=0,this.finishedAt=-1/0,this.took=0}};let k=e=>Math.max(...e.map(e=>e<0?-1.8125*e:e)),A=[0,0,0,0];function j(e){return e[2]<=e[0]||e[3]<=e[1]}function M(e,t){return j(e)?t:j(t)?e:[Math.min(e[0],t[0]),Math.min(e[1],t[1]),Math.max(e[2],t[2]),Math.max(e[3],t[3])]}function N(e,t){let n=[Math.max(e[0],t[0]),Math.max(e[1],t[1]),Math.min(e[2],t[2]),Math.min(e[3],t[3])];return j(n)?A:n}function P(e,t){return!j(e)&&!j(t)&&e[0]<t[2]&&t[0]<e[2]&&e[1]<t[3]&&t[1]<e[3]}function F(e,t){return j(t)?!0:!j(e)&&t[0]>=e[0]&&t[1]>=e[1]&&t[2]<=e[2]&&t[3]<=e[3]}function I(e,t){return j(e)?e:[e[0]-t,e[1]-t,e[2]+t,e[3]+t]}function ee(e,t,n,r){return[e,t,e+n,t+r]}function L(e,t,n,r){return j(e)?A:N([Math.floor(e[0]*t),Math.floor(e[1]*t),Math.ceil(e[2]*t),Math.ceil(e[3]*t)],[0,0,n,r])}let R=e=>j(e)?0:(e[2]-e[0])*(e[3]-e[1]);function te(e,t){if(j(t))return[...e];let n=t,r=[...e];for(let e=!0;e;){e=!1;let t=[];for(let i of r){let r=M(n,i);R(r)<=1.25*(R(n)+R(i))?(n=r,e=!0):t.push(i)}r=t}return[...r,n]}function ne(e,t){let n=A,r=-1;for(let i of e){if(F(i,t))return i;let e=R(N(i,t));e>r&&(n=i,r=e)}return n}function z(e,t){return j(t)||e.some(e=>F(e,t))}function B(e,t){let n=e.filter(e=>!t.some(t=>F(t,e)));n.length+t.length>32&&(n=[]);for(let e of t)j(e)||(n=V(n,e));return n}function V(e,t){let n=t,r=[...e];for(let e=!0;e;){e=!1;let t=[];for(let i of r){let r=re(n,i);r?(n=r,e=!0):t.push(i)}r=t}return r.push(n),r}function re(e,t){return e[1]===t[1]&&e[3]===t[3]&&(e[2]===t[0]||t[2]===e[0])?[Math.min(e[0],t[0]),e[1],Math.max(e[2],t[2]),e[3]]:e[0]===t[0]&&e[2]===t[2]&&(e[3]===t[1]||t[3]===e[1])?[e[0],Math.min(e[1],t[1]),e[2],Math.max(e[3],t[3])]:null}function ie(e,t,n){if(j(t)||F(e,t))return A;if(j(e))return n;let r=e[0]<=t[0]&&e[2]>=t[2],i=e[1]<=t[1]&&e[3]>=t[3];return r&&e[1]<=t[1]?[n[0],e[3],n[2],n[3]]:r&&e[3]>=t[3]?[n[0],n[1],n[2],e[1]]:i&&e[0]<=t[0]?[e[2],n[1],n[2],n[3]]:i&&e[2]>=t[2]?[n[0],n[1],e[0],n[3]]:n}var H=class{items=/* @__PURE__ */ new Map;clips=/* @__PURE__ */ new Map;scrollers=/* @__PURE__ */ new Map;backdrop=[0,0,0,0];clipVersion=0;pageVersion=0;damage=[];damageFloor=0;stillFloor=0;ownerVersions=/* @__PURE__ */ new Map;anchors=/* @__PURE__ */ new Map;waitingAnchor=/* @__PURE__ */ new Set;spans=null;bitmapOwners=/* @__PURE__ */ new Map;instancesStale=!0;builtGeneration=-1;instanceBacking=/* @__PURE__ */ new Float32Array;instanceData=/* @__PURE__ */ new Float32Array;groups=/* @__PURE__ */ new Map;itemSlots=/* @__PURE__ */ new Map;dirtyStart=1/0;dirtyEnd=0;slots=/* @__PURE__ */ new Map;clipIndex=/* @__PURE__ */ new Map;clipTable=/* @__PURE__ */ new Float32Array;clipsStale=!0;scrollerIndex=/* @__PURE__ */ new Map;scrollerIds=[];scrollerParent=[];scrollerDepth=[];scrollersStale=!0;ownOffsets=/* @__PURE__ */ new Float32Array;resolved=/* @__PURE__ */ new Uint8Array;offsets=/* @__PURE__ */ new Float32Array;baseScroller=/* @__PURE__ */ new Map;innerScrollers=/* @__PURE__ */ new Map;pageGroups=[];pageGroupsAt=-1;movers={scrollers:[],flat:[]};apply(e,t){if(e.reset){for(let e of this.ownerVersions.keys())this.bump(e);for(let e of this.items.values())this.bump(e.owner);this.items.clear(),this.clips.clear(),this.scrollers.clear(),this.anchors.clear(),this.waitingAnchor.clear()}for(let t of e.remove){let e=this.items.get(t);e&&(this.bump(e.owner,e),this.items.delete(t),this.anchors.delete(t),this.waitingAnchor.delete(t))}let n=!this.instancesStale&&!e.reset&&e.remove.length===0&&e.clips.length===0&&e.scrollers.length===0&&e.releaseBitmaps.length===0&&this.builtGeneration===t.generation;for(let t of e.upsert){let e=this.items.get(t.key),r=e?se(e,t):null;if(r)for(let e of r)this.bump(t.owner,t,e);else e&&this.bump(e.owner,e),this.bump(t.owner,t);this.items.set(t.key,t);let i=t.reordered&&this.anchors.has(t.key);i||this.anchors.delete(t.key),t.owner===0?n&&!this.scrollerIndex.has(t.scroller)&&(n=!1):(i||this.waitingAnchor.add(t.key),n=!1)}if(e.clips.length||e.scrollers.length||e.reset){let t=/* @__PURE__ */ new Set;for(let n of e.clips){let e=this.clips.get(n.id);e&&he(e,n)||t.add(n.id),this.clips.set(n.id,n)}for(let t of e.scrollers)this.scrollers.set(t.id,t);this.clipsStale=!0,this.scrollersStale=!0,this.clipVersion+=1,e.reset||e.scrollers.length?this.bumpAll():t.size&&this.bumpClipped(t)}let[r,i,a,o]=e.backdrop,[s,c,l,u]=this.backdrop;(r!==s||i!==c||a!==l||o!==u)&&(this.backdrop=e.backdrop,this.bump(0,null));for(let n of e.releaseBitmaps)t.release(n);for(let n of e.bitmaps){t.put(n.id,n.image,n.snapshot);let e=this.bitmapOwners.get(n.id);if(e){for(let t of e)t!==0&&this.bump(t);if(e.has(0))for(let e of this.items.values())e.owner===0&&e.kind===\`bitmap\`&&e.bitmap===n.id&&this.bump(0,e,null,!0)}}if(n&&e.upsert.length>0&&this.builtGeneration===t.generation){let n=!0;for(let r of e.upsert)if(!this.patchItemInPlace(r,t)){n=!1;break}n||(this.instancesStale=!0,this.scrollersStale=!0)}else(e.upsert.length||e.remove.length||e.reset||e.clips.length||e.scrollers.length)&&(this.instancesStale=!0,(e.upsert.length||e.reset)&&(this.scrollersStale=!0))}reset(){this.items.clear(),this.clips.clear(),this.scrollers.clear(),this.backdrop=[0,0,0,0],this.clipVersion+=1,this.pageVersion=0,this.damage=[],this.damageFloor=0,this.stillFloor=0,this.ownerVersions.clear(),this.anchors.clear(),this.waitingAnchor.clear(),this.bitmapOwners=/* @__PURE__ */ new Map,this.instancesStale=!0,this.builtGeneration=-1,this.instanceData=this.instanceBacking.subarray(0,0),this.groups=/* @__PURE__ */ new Map,this.itemSlots=/* @__PURE__ */ new Map,this.dirtyStart=1/0,this.dirtyEnd=0,this.slots=/* @__PURE__ */ new Map,this.clipIndex=/* @__PURE__ */ new Map,this.clipTable=/* @__PURE__ */ new Float32Array,this.clipsStale=!0,this.scrollerIndex=/* @__PURE__ */ new Map,this.scrollerIds=[],this.scrollerParent=[],this.scrollerDepth=[],this.scrollersStale=!0,this.baseScroller=/* @__PURE__ */ new Map,this.innerScrollers=/* @__PURE__ */ new Map,this.pageGroups=[],this.pageGroupsAt=-1}patchItemInPlace(e,t){let n=this.itemSlots.get(e.key);if(!n||n.owner!==e.owner||n.order!==e.order||n.kind!==e.kind)return!1;let r=this.instanceData;if(e.kind===\`bitmap\`){let i=t.get(e.bitmap);if(!i||i.page!==n.page||n.count!==1)return!1;let a=this.bitmapOwners.get(e.bitmap);a||this.bitmapOwners.set(e.bitmap,a=/* @__PURE__ */ new Set),a.add(e.owner),this.writeBitmap(r,n.start,e,i)}else{if(n.overlay!==e.overlay)return!1;let t=0;for(let n=e.shadows.length-1;n>=0;--n){let r=e.shadows[n];r&&r.color[3]>0&&(t+=1)}let i=e.border.some(e=>e>0)&&e.borderColor[3]>0,a=e.fill[3]>0||i;if(a&&(t+=1),t!==n.count)return!1;let o=n.start;for(let t=e.shadows.length-1;t>=0;--t){let n=e.shadows[t];!n||n.color[3]<=0||(this.writeShadow(r,o,e,t),o+=1)}a&&this.writeBox(r,o,e)}return n.start<this.dirtyStart&&(this.dirtyStart=n.start),n.start+n.count>this.dirtyEnd&&(this.dirtyEnd=n.start+n.count),!0}invalidate(){this.instancesStale=!0}ownerVersion(e){return e===0?this.pageVersion:this.ownerVersions.get(e)??0}assignAnchors(e,t){if(!this.waitingAnchor.size)return;let n=/* @__PURE__ */ new Map;for(let t of e)n.set(t.id,t);for(let e of this.waitingAnchor){let r=this.items.get(e);if(!r){this.waitingAnchor.delete(e);continue}let i=n.get(r.owner);if(!i)continue;let a=this.ownerBaseScroller(r.owner),o=t[a*4]??0,s=t[a*4+1]??0;this.anchors.set(e,[i.screen.x-o,i.screen.y-s,...pe(i)]),this.waitingAnchor.delete(e),this.instancesStale=!0,this.bump(r.owner)}}instances(e){if(!this.instancesStale&&this.builtGeneration===e.generation){let e=this.dirtyEnd>this.dirtyStart?this.dirtyStart:0,t=this.dirtyEnd>this.dirtyStart?this.dirtyEnd:0;return this.dirtyStart=1/0,this.dirtyEnd=0,{data:this.instanceData,groups:this.groups,rebuilt:!1,dirtyStart:e,dirtyEnd:t}}return this.ensureTables(),this.build(e),this.instancesStale=!1,this.builtGeneration=e.generation,this.dirtyStart=1/0,this.dirtyEnd=0,{data:this.instanceData,groups:this.groups,rebuilt:!0,dirtyStart:0,dirtyEnd:0}}clipData(){return this.ensureTables(),this.clipTable}within(e,t,n=-1){this.ensureTables();let r=e.slice(),i=this.scrollerIndex.get(t);if(i===void 0)return r;let a=this.scrollerIndex.get(n)??-1,o=this.scrollerParent.length;for(let e=0;e<o;e+=1)for(let t=e,n=0;t>=0&&n<64&&t!==a;n+=1){if(t===i){r[e*4+2]=1;break}let n=this.scrollerParent[t]??-1;if(n===t)break;t=n}return r}scrollOffsets(e,t=0,n=0){this.ensureTables();let r=this.scrollerParent.length;this.offsets.length===r*4?(this.ownOffsets.fill(0),this.resolved.fill(0)):(this.ownOffsets=new Float32Array(r*2),this.resolved=new Uint8Array(r),this.offsets=new Float32Array(r*4));let i=this.ownOffsets,a=this.offsets,o=this.resolved;for(let t=0;t+2<e.length;t+=3){let n=this.scrollerIndex.get(e[t]??-1);n!==void 0&&(i[n*2]=-(e[t+1]??0),i[n*2+1]=-(e[t+2]??0))}r&&(i[0]=(i[0]??0)+t,i[1]=(i[1]??0)+n);let s=(e,t)=>{if(o[e])return;let n=this.scrollerParent[e]??-1,r=0,c=0;n>=0&&n!==e&&t<64&&(s(n,t+1),r=a[n*4]??0,c=a[n*4+1]??0),a[e*4]=(i[e*2]??0)+r,a[e*4+1]=(i[e*2+1]??0)+c,o[e]=1};for(let e=0;e<r;e+=1)s(e,0);return a}ownerSpan(e){if(this.ownerScrollers(e).length)return null;if(!this.spans){let e=this.spans=/* @__PURE__ */ new Map;for(let t of this.items.values()){if(t.owner===0)continue;let n=e.get(t.owner);if(n===null)continue;let r=this.anchors.get(t.key);if(!r){e.set(t.owner,null);continue}let[i,a,o,s]=r,[c,l,u,d]=oe(t);e.set(t.owner,M(n??A,[(c-i)/o,(l-a)/s,(u-i)/o,(d-a)/s]))}}let t=this.spans.get(e);return t===void 0?A:t}ownerBaseScroller(e){return this.ensureTables(),this.baseScroller.get(e)??0}ownerScrollers(e){return this.ensureTables(),this.innerScrollers.get(e)??ae}scrollerId(e){return this.scrollerIds[e]??0}pageMovers(e,t,n){let{scrollers:r,flat:i}=this.movers;if(r.length=0,i.length=0,j(e))return this.movers;this.ensureTables(),this.pageGroupsAt!==this.pageVersion&&this.buildPageGroups();let a=I(e,32),o=N(I(e,2),t);for(let e of this.pageGroups){if(!de(e.bounds,n,e.scroller,a)||!e.clips.every(e=>de(e.rect,n,e.scroller,a)))continue;let t=e.clips.every(e=>fe(e.even,n,e.scroller,o)),s=i.length,c=!1;for(let r of e.items)if(de(r.box,n,e.scroller,a)){if(!t||!fe(r.even,n,e.scroller,o)){c=!0;break}i.push(r.key)}if(c){i.length=s;for(let t of e.scrollers)r.includes(t)||r.push(t)}}return r.length>1&&r.sort((e,t)=>this.scrollerId(e)-this.scrollerId(t)),i.length>1&&i.sort((e,t)=>e-t),this.movers}ownerSlots(){return this.slots}bump(e,t=null,n=null,r=!1){if(e!==0){this.spans=null,this.ownerVersions.set(e,(this.ownerVersions.get(e)??0)+1);return}this.pageVersion+=1;let i=t?.scroller??0,a=0,o=0,s=0,c=0;if(t&&([a,o,s,c]=n??oe(t)),this.damage.push({version:this.pageVersion,scroller:i,scrollerIdx:this.scrollerIndex.get(i)??0,global:!t,film:r,x0:a,y0:o,x1:s,y1:c}),this.damage.length>256){let e=this.damage.splice(0,128);this.damageFloor=e[e.length-1]?.version??this.damageFloor,this.stillFloor=e.findLast(e=>!e.film)?.version??this.stillFloor}}pageScroll(e){return this.ensureTables(),this.pageGroupsAt!==this.pageVersion&&this.buildPageGroups(),[...new Set(this.pageGroups.flatMap(e=>e.scrollers))].map(t=>\`\${this.scrollerId(t)}@\${e[t*4]},\${e[t*4+1]}\`).join(\` \`)}pageStamp(e,t,n=!1){let r=n?this.stillFloor:this.damageFloor;if(!this.damage.length)return r;let i=!j(e),a=e[0]-2,o=e[1]-2,s=e[2]+2,c=e[3]+2;for(let e=this.damage.length-1;e>=0;--e){let l=this.damage[e];if(!l||l.version<=r)break;if(n&&l.film)continue;if(l.global)return l.version;if(!i)continue;let u=l.scrollerIdx,d=t[u*4]??0,f=t[u*4+1]??0,p=l.x0+d,m=l.y0+f,h=l.x1+d,g=l.y1+f;if(h>p&&g>m&&p<s&&a<h&&m<c&&o<g)return l.version}return r}pageDamage(e,t,n,r){if(r<(n?this.stillFloor:this.damageFloor))return null;let i=I(e,2),a=A;for(let e=this.damage.length-1;e>=0;--e){let o=this.damage[e];if(!o||o.version<=r)break;if(n&&o.film)continue;if(o.global)return null;let s=t[o.scrollerIdx*4]??0,c=t[o.scrollerIdx*4+1]??0;a=M(a,N(I([o.x0+s,o.y0+c,o.x1+s,o.y1+c],2),i))}return a}bumpClipped(e){let t=/* @__PURE__ */ new Map,n=r=>{if(r===0)return!1;let i=t.get(r);if(i!==void 0)return i;t.set(r,!1);let a=this.clips.get(r),o=e.has(r)||a!==void 0&&n(a.parent);return t.set(r,o),o};for(let e of this.items.values())n(e.clip)&&this.bump(e.owner,e)}bumpAll(){this.bump(0,null);for(let e of this.ownerVersions.keys())this.bump(e);for(let e of this.items.values())e.owner!==0&&!this.ownerVersions.has(e.owner)&&this.bump(e.owner)}ensureTables(){this.scrollersStale&&this.buildScrollers(),this.clipsStale&&this.buildClips()}buildScrollers(){this.scrollersStale=!1,this.clipsStale=!0,this.pageGroupsAt=-1;let e=/* @__PURE__ */ new Map([[0,0]]),t=[-1],n=(n,r)=>{e.has(n)||(e.set(n,t.length),t.push(r))};for(let e of this.scrollers.values())e.id!==0&&n(e.id,e.parent);for(let e of this.items.values())n(e.scroller,0);for(let e of this.clips.values())n(e.scroller,0);this.scrollerIndex=e,this.scrollerIds=[...e.keys()];for(let t of this.damage)t.scrollerIdx=e.get(t.scroller)??0;this.scrollerParent=t.map((t,n)=>n===0?-1:e.get(t)??0),this.scrollerDepth=this.scrollerParent.map((e,t)=>{let n=0;for(let e=t;e>0&&n<64;n+=1)e=this.scrollerParent[e]??0;return n});let r=/* @__PURE__ */ new Map;for(let t of this.items.values()){if(t.owner===0)continue;let n=t.scroller;for(let e=this.scrollers.get(n);e&&e.owner===t.owner;e=this.scrollers.get(n))n=e.parent;let i=e.get(n)??0,a=r.get(t.owner);(a===void 0||(this.scrollerDepth[i]??0)<(this.scrollerDepth[a]??0))&&r.set(t.owner,i)}this.baseScroller=r;let i=/* @__PURE__ */ new Map;for(let t of this.items.values()){if(t.owner===0)continue;let n=i.get(t.owner);n||i.set(t.owner,n=/* @__PURE__ */ new Set),n.add(e.get(t.scroller)??0);for(let r of this.clipsAround(t.clip))n.add(e.get(r.scroller)??0)}let a=/* @__PURE__ */ new Map;for(let[e,t]of i)t.delete(r.get(e)??0),t.size&&a.set(e,[...t]);this.innerScrollers=a}clipsAround(e){let t=[];for(let n=e;n!==0&&t.length<64;){let e=this.clips.get(n);if(!e||(t.push(e),e.parent===n))break;n=e.parent}return t}buildPageGroups(){this.pageGroupsAt=this.pageVersion;let e=this.scrollerIndex,t=/* @__PURE__ */ new Map,n=[];for(let r of this.items.values()){if(r.owner!==0)continue;let i=t.get(r.scroller);i||t.set(r.scroller,i=/* @__PURE__ */ new Map);let a=i.get(r.clip),o=oe(r);if(a)a.bounds=M(a.bounds,o);else{let t=e.get(r.scroller)??0,s=this.clipsAround(r.clip).map(({rect:t,radii:n,polygon:r,mask:i,scroller:a})=>({scroller:e.get(a)??0,rect:ee(t.x,t.y,t.width,t.height),even:r||i?A:ue(t,k(n))}));a={scroller:t,clips:s,scrollers:[.../* @__PURE__ */ new Set([t,...s.map(e=>e.scroller)])],bounds:o,items:[]},i.set(r.clip,a),n.push(a)}a.items.push({key:r.key,box:o,even:le(r)})}this.pageGroups=n}buildClips(){this.clipsStale=!1;let e=/* @__PURE__ */ new Map;for(let t of this.clips.values())t.id!==0&&e.set(t.id,e.size);let t=Math.max(1,e.size)*12,n=0;for(let e of this.clips.values())n+=(e.polygon?.points.length??0)*2,e.mask&&(n+=4+e.mask.stops.length*2);let r=new Float32Array(t+n),i=t/4;for(let t of this.clips.values()){let n=e.get(t.id);if(n===void 0)continue;let a=n*12;if(r[a]=t.rect.x,r[a+1]=t.rect.y,r[a+2]=t.rect.width,r[a+3]=t.rect.height,U(r,a+4,t.radii),r[a+8]=this.scrollerIndex.get(t.scroller)??0,r[a+9]=t.parent===t.id?-1:e.get(t.parent)??-1,t.mask){let{axis:e,stops:n}=t.mask;r[a+10]=i,r[a+11]=128+n.length/2,r.set(e,i*4),i+=1;for(let e=0;e<n.length;e+=2,i+=1)r[i*4]=n[e],r[i*4+1]=n[e+1]}else if(t.polygon){let{points:e,evenOdd:n}=t.polygon;r[a+10]=i,r[a+11]=(n?-1:1)*e.length/2;for(let t=0;t<e.length;t+=2,i+=1)r[i*4]=e[t],r[i*4+1]=e[t+1]}}this.clipIndex=e,this.clipTable=r}build(e){let t=/* @__PURE__ */ new Map;for(let e of this.items.values()){let n=t.get(e.owner);n||t.set(e.owner,n=[]),n.push(e)}let n=0;for(let e of t.values()){e.sort((e,t)=>e.order-t.order);for(let t of e)n+=t.kind===\`box\`?1+t.shadows.length:1}let r=n*32;this.instanceBacking.length<r&&(this.instanceBacking=new Float32Array(Math.max(r,this.instanceBacking.length*2)));let i=this.instanceBacking;i.fill(0,0,r),this.slots=/* @__PURE__ */ new Map([[0,0]]);for(let e of t.keys())this.slots.has(e)||this.slots.set(e,this.slots.size);let a=/* @__PURE__ */ new Map,o=/* @__PURE__ */ new Map,s=/* @__PURE__ */ new Map,c=0;for(let[n,r]of t){let t=[],l=c,u=-1,d=c;for(let a of r){if(a.kind===\`bitmap\`){let r=o.get(a.bitmap);r||o.set(a.bitmap,r=/* @__PURE__ */ new Set),r.add(n);let d=e.get(a.bitmap);if(!d)continue;let f=d.page-d.page%4;u!==-1&&u!==f&&(t.push({start:l,count:c-l,page:u}),l=c),u=f,s.set(a.key,{start:c,count:1,owner:n,order:a.order,kind:\`bitmap\`,page:d.page}),this.writeBitmap(i,c,a,d),c+=1;continue}let r=c;for(let e=a.shadows.length-1;e>=0;--e){let t=a.shadows[e];!t||t.color[3]<=0||(this.writeShadow(i,c,a,e),c+=1)}let d=a.border.some(e=>e>0)&&a.borderColor[3]>0;(a.fill[3]>0||d)&&(a.overlay&&c>l&&t.push({start:l,count:c-l,page:u}),this.writeBox(i,c,a),a.overlay&&(t.push({start:c,count:1,page:-1,overlay:!0}),l=c+1,u=-1),c+=1),s.set(a.key,{start:r,count:c-r,owner:n,order:a.order,kind:\`box\`,page:-1,...a.overlay?{overlay:!0}:{}})}c>l&&t.push({start:l,count:c-l,page:u}),a.set(n,{owner:n,runs:t,count:c-d})}this.instanceData=i.subarray(0,c*32),this.groups=a,this.bitmapOwners=o,this.itemSlots=s}writeCommon(e,t,n,r){let i=t*32;e[i]=n.rect.x,e[i+1]=n.rect.y,e[i+2]=n.rect.width,e[i+3]=n.rect.height,U(e,i+4,n.radii),e[i+20]=r,e[i+21]=n.clip===0?-1:this.clipIndex.get(n.clip)??-1,e[i+22]=this.scrollerIndex.get(n.scroller)??0,e[i+23]=n.opacity;let a=this.anchors.get(n.key);return n.owner!==0&&a?U(e,i+24,a):(e[i+24]=0,e[i+25]=0,e[i+26]=1,e[i+27]=1),e[i+28]=n.owner!==0&&a?this.slots.get(n.owner)??0:0,i}writeBox(e,t,n){let r=this.writeCommon(e,t,n,n.overlay?3:0);me(e,r+8,n.fill),U(e,r+12,n.border),me(e,r+16,n.borderColor)}writeShadow(e,t,n,r){let i=n.shadows[r];if(!i)return;let a=this.writeCommon(e,t,n,2);e[a+8]=0,e[a+9]=0,e[a+10]=0,e[a+11]=0,e[a+12]=i.blur/2,e[a+13]=i.spread,e[a+14]=i.x,e[a+15]=i.y,me(e,a+16,i.color)}writeBitmap(e,t,n,{x:r,y:i,pageWidth:a,pageHeight:o,page:s}){let c=this.writeCommon(e,t,n,1),l=n.source;e[c+8]=(r+l.x)/a,e[c+9]=(i+l.y)/o,e[c+10]=(r+l.x+l.width)/a,e[c+11]=(i+l.y+l.height)/o,e[c+12]=1/a,e[c+13]=1/o,e[c+14]=s%4,e[c+15]=0,e[c+16]=0,e[c+17]=0,e[c+18]=0,e[c+19]=0}};let ae=[];function oe(e){let{x:t,y:n,width:r,height:i}=e.rect,a=0;if(e.kind===\`box\`)for(let t of e.shadows)a=Math.max(a,Math.max(Math.abs(t.x),Math.abs(t.y))+t.blur+Math.max(0,t.spread));return[t-a,n-a,t+r+a,n+i+a]}function se(e,t){if(e.kind!==\`box\`||t.kind!==\`box\`||t.owner!==0)return null;let n=e.rect,r=t.rect;if(n.x!==r.x||n.y!==r.y||e.owner!==t.owner||e.order!==t.order||e.scroller!==t.scroller||e.clip!==t.clip||e.opacity!==t.opacity||e.fill.some((e,n)=>e!==t.fill[n])||!ce(e)||!ce(t))return null;let i=Math.max(n.width,r.width),a=Math.max(n.height,r.height),o=[];return n.width!==r.width&&o.push([r.x+Math.min(n.width,r.width),r.y,r.x+i,r.y+a]),n.height!==r.height&&o.push([r.x,r.y+Math.min(n.height,r.height),r.x+i,r.y+a]),o}function ce(e){return e.shadows.length===0&&e.radii.every(e=>e===0)&&e.border.every(e=>e===0)}function le(e){return e.kind===\`box\`?ue(e.rect,k(e.radii)+Math.max(...e.border)):A}function ue(e,t){return[e.x+t,e.y+t,e.x+e.width-t,e.y+e.height-t]}function de(e,t,n,r){let i=t[n*4]??0,a=t[n*4+1]??0;return e[0]+i<r[2]&&r[0]<e[2]+i&&e[1]+a<r[3]&&r[1]<e[3]+a}function fe(e,t,n,r){let i=t[n*4]??0,a=t[n*4+1]??0;return e[0]+i<=r[0]&&e[1]+a<=r[1]&&e[2]+i>=r[2]&&e[3]+a>=r[3]}function pe(e){let t=e.size.width>0?e.screen.width/e.size.width:1,n=e.size.height>0?e.screen.height/e.size.height:1;return[t||1,n||1]}function U(e,t,n){e[t]=n[0]??0,e[t+1]=n[1]??0,e[t+2]=n[2]??0,e[t+3]=n[3]??0}function me(e,t,n){let r=n[3];e[t]=n[0]*r,e[t+1]=n[1]*r,e[t+2]=n[2]*r,e[t+3]=r}function he(e,t){return e.parent===t.parent&&e.scroller===t.scroller&&e.rect.x===t.rect.x&&e.rect.y===t.rect.y&&e.rect.width===t.rect.width&&e.rect.height===t.rect.height&&e.radii.every((e,n)=>e===t.radii[n])&&n(e.polygon,t.polygon)&&r(e.mask,t.mask)}let W=[1.5,3.5,7,14,24,32];function G(e=0){if(e<=0)return[];let t=W.findIndex(t=>t>=e);return t<0?W:W.slice(0,t+1)}function ge(e,t){let n=e/(2**(2*t)*(1-e)+e);return n*n*(3-2*n)}function _e(e,t){let n=typeof t==\`number\`?e=>ge(e,t):t,r=G(e),i=[0,...W].map(e=>e*e),a=t=>{if(t<=0)return 0;let r=Math.sqrt(t)/e;if(r>=1)return 1;let i=0,a=1;for(let e=0;e<24;e+=1){let e=(i+a)/2;n(e)<r?i=e:a=e}return(i+a)/2};return r.map((e,t)=>{let n=t+1,o=i[n-1],s=i[n+1]??1/0;return{sigma:e,from:a(o-.25*(o-(i[n-2]??0))),to:t===r.length-1?1:a(s+.25*((i[n+2]??s*2)-s))}})}var ve=\`#version 300 es
// Frost, steps 2 and 3: one axis of a separable Gaussian over the cells.
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform ivec2 uAxis;
uniform int uTaps;
// exp(-0.5 tap^2 / sigma^2) for taps 1..16, computed once per frost on the CPU
uniform float uWeights[16];
// Coast: the first and last cell that belong to this frost, when several share a target
uniform ivec4 uBounds;

out vec4 outColor;

void main() {
  ivec2 at = clamp(ivec2(gl_FragCoord.xy), uBounds.xy, uBounds.zw);
  vec4 sum = texelFetch(uSource, at, 0);
  float total = 1.0;
  for (int tap = 1; tap <= 16; tap += 1) {
    if (tap > uTaps) break;
    float weight = uWeights[tap - 1];
    ivec2 ahead = clamp(at + uAxis * tap, uBounds.xy, uBounds.zw);
    ivec2 behind = clamp(at - uAxis * tap, uBounds.xy, uBounds.zw);
    sum += (texelFetch(uSource, ahead, 0) + texelFetch(uSource, behind, 0)) * weight;
    total += 2.0 * weight;
  }
  outColor = sum / total;
}
\`,ye=\`#version 300 es
// Frost, step 1: average the backdrop over one cell (a few CSS px) per texel. Colors are
// averaged as color^gamma: above 1 the average leans to the lighter detail (light glass), below
// 1 to the darker (dark glass), which keeps the frost from looking muddy.
precision highp float;
precision highp int;

uniform sampler2D uSource;
uniform vec2 uSourceSize;
// source texels per cell
uniform float uCell;
// samples per axis
uniform int uTaps;
uniform float uGamma;
// Coast: where the frost's first cell stands in the target, when several share one
uniform vec2 uOrigin;

out vec4 outColor;

vec3 sampleAt(float u, float v, vec3 gamma) {
  vec4 texel = texture(uSource, vec2(u, v));
  return pow(max(texel.rgb, vec3(0.0)), gamma);
}

void main() {
  vec2 origin = (gl_FragCoord.xy - 0.5 - uOrigin) * uCell;
  // The samples lie on a grid: each column's u and each row's v, worked out once.
  float columns[8];
  float rows[8];
  for (int i = 0; i < 8; i += 1) {
    if (i >= uTaps) break;
    vec2 uv = (origin + (vec2(float(i)) + 0.5) / float(uTaps) * uCell) / uSourceSize;
    columns[i] = uv.x;
    rows[i] = uv.y;
  }
  vec3 gamma = vec3(uGamma);
  vec3 sum = vec3(0.0);
  // Static bounds let the compiler unroll the grid and use constant indices.
  // Keep the samples in row-major order and the macro on one line for minification.
#define GRID(N) for (int y = 0; y < N; y += 1) for (int x = 0; x < N; x += 1) sum += sampleAt(columns[x], rows[y], gamma)
  if (uTaps == 1) { GRID(1); }
  else if (uTaps == 2) { GRID(2); }
  else if (uTaps == 3) { GRID(3); }
  else if (uTaps == 4) { GRID(4); }
  else if (uTaps == 5) { GRID(5); }
  else if (uTaps == 6) { GRID(6); }
  else if (uTaps == 7) { GRID(7); }
  else { GRID(8); }
#undef GRID
  // Glass reads only the frost's color, so its alpha stays opaque.
  outColor = vec4(sum / float(uTaps * uTaps), 1.0);
}
\`,be=\`#version 300 es
// One triangle covering the viewport; passes restrict themselves with the scissor.
void main() {
  vec2 corner = vec2(float((gl_VertexID & 1) * 4 - 1), float((gl_VertexID >> 1) * 4 - 1));
  gl_Position = vec4(corner, 0.0, 1.0);
}
\`;function xe(e){let t=Math.min(4,Math.max(1,e/2.5));return Math.max(t,2.5*e/16)}function Se(e){return Math.min(16,Math.ceil(2.5*e/xe(e)))}function Ce(e){if(e<=0)return 0;let t=xe(e);return(Se(e)+2)*t+2}var we=class e{gl;down;blur;uDown;uBlur;entries=/* @__PURE__ */ new Map;scratch=/* @__PURE__ */ new Map;shared=/* @__PURE__ */ new Map;frame=0;blurSigma=NaN;static begin(e){return{down:f(e,\`frost downsample\`,be,ye),blur:f(e,\`frost blur\`,be,ve)}}constructor(t,n){this.gl=t;let r=n??e.begin(t);this.down=p(t,r.down),this.blur=p(t,r.blur),this.uDown=v(t,this.down,[\`uSource\`,\`uSourceSize\`,\`uCell\`,\`uTaps\`,\`uGamma\`,\`uOrigin\`]),this.uBlur=v(t,this.blur,[\`uSource\`,\`uAxis\`,\`uTaps\`,\`uWeights\`,\`uBounds\`]),c(t).use(this.down),t.uniform1i(this.uDown.uSource,0),c(t).use(this.blur),t.uniform1i(this.uBlur.uSource,0)}beginFrame(){this.frame+=1}ensure(e,t,n,r,i,a){let o=this.gl,s=xe(n),c=Math.max(1,Math.ceil(a.width/s)),l=Math.max(1,Math.ceil(a.height/s)),u=\`\${e}|\${n}|\`,d=\`\${u}\${r}\`,f=this.entries.get(d);f&&(f.width!==c||f.height!==l)&&(this.free(d,f),f=void 0);let p=f!==void 0&&f.signature!==t.signature;if(!f){let e=[...this.entries].filter(([e,t])=>e.startsWith(u)&&t.usedAt<this.frame);if(e.length>3){e.sort((e,t)=>e[1].usedAt-t[1].usedAt);for(let[t,n]of e.slice(0,-3))this.free(t,n)}let t=y(o,c,l),i=n/s;f={cell:s,sigma:i,taps:Se(n),weights:Te(i),gamma:r,width:c,height:l,blurred:t,frost:{texture:t.texture,uvScale:[1/(s*c),1/(s*l)],gamma:r},signature:\`\`,valid:[],usedAt:this.frame},this.entries.set(d,f)}f.usedAt=this.frame,p&&(f.valid=[]),f.signature=t.signature;let m=[];for(let e of i){if(j(e))continue;let n=De(e,s,f);if(j(n))continue;let r=N(I(n,1),[0,0,c,l]);if(!Oe(f.valid,r).length)continue;let i=N(p?r:De(I(e,64),s,f),Ee(f,t,e,a));if(j(i))continue;let o=Oe(f.valid,i);f.valid.length+o.length>12&&(f.valid=[],o=[i]);for(let e of o)m.push(e),f.valid=V(f.valid,e)}return m.length&&this.compute(f,t,m,a),f.frost}sweep(){for(let[e,t]of this.entries)this.frame-t.usedAt>120&&this.free(e,t);for(let[e,t]of this.shared)this.frame-t.usedAt>120&&this.freeShared(e,t)}reset(){for(let[e,t]of this.entries)this.free(e,t);for(let[e,t]of this.shared)this.freeShared(e,t);this.frame=0}dispose(){for(let[e,t]of this.entries)this.free(e,t);for(let[e,t]of this.shared)this.freeShared(e,t);this.gl.deleteProgram(this.down),this.gl.deleteProgram(this.blur)}compute(e,t,n,r){let i=this.gl,a=this.scratchFor(e.width,e.height),o=e.cell,s=[0,0,e.width,e.height],l=Ae(n,e.taps,e.taps,s),u=Ae(n,0,e.taps,s),d=c(i);d.blend(!1),d.viewport(0,0,e.width,e.height),d.use(this.down),d.framebuffer(a.down.framebuffer),this.startAfresh(),d.uniform2f(this.uDown.uOrigin,0,0),d.texture(0,t.target.texture),d.uniform2f(this.uDown.uSourceSize,t.target.width,t.target.height);let f=o*t.target.width/r.width;d.uniform1f(this.uDown.uCell,f),d.uniform1i(this.uDown.uTaps,Math.min(8,Math.max(1,Math.ceil(f/2)))),d.uniform1f(this.uDown.uGamma,e.gamma),je(i,l),d.use(this.blur),d.uniform1i(this.uBlur.uTaps,e.taps),i.uniform4i(this.uBlur.uBounds,0,0,e.width-1,e.height-1),this.blurSigma!==e.sigma&&(i.uniform1fv(this.uBlur.uWeights,e.weights),this.blurSigma=e.sigma),d.framebuffer(a.across.framebuffer),this.startAfresh(),d.texture(0,a.down.texture),i.uniform2i(this.uBlur.uAxis,1,0),je(i,u),d.framebuffer(e.blurred.framebuffer),d.texture(0,a.across.texture),i.uniform2i(this.uBlur.uAxis,0,1),je(i,n)}startAfresh(){let e=c(this.gl);e.unclip(),e.clear(0,0,0,0)}ensureTogether(e,t,n,r,i,a){let o=\`\${t}|\${n.signature}|\${r}|\${a.width}x\${a.height}|\${i.join(\`|\`)}\`,s=this.shared.get(e);if(s?.signature===o)return s.usedAt=this.frame,s.frosts;let l=i.map(([e,t])=>{let n=xe(e),r=Se(e),i=[0,0,Math.max(1,Math.ceil(a.width/n)),Math.max(1,Math.ceil(a.height/n))],o=De(t,n,{width:i[2],height:i[3]}),s=j(t)||j(o),c=s?A:I(o,1),l=s?A:N(I(c,r),i);return{cell:n,taps:r,sigma:e/n,cells:c,held:l,room:M(c,l),empty:s,x:0,y:0}}),u=l.map(({room:e})=>e[2]-e[0]+1),d=l.map(({room:e})=>e[3]-e[1]+1),f=e=>e.reduce((e,t)=>e+t,0),p=f(u)*Math.max(...d)<=Math.max(...u)*f(d),m=0;l.forEach((e,t)=>{p?e.x=m:e.y=m,m+=p?u[t]:d[t]});let h=Math.ceil((p?m:Math.max(...u))/64)*64,g=Math.ceil((p?Math.max(...d):m)/64)*64,_=this.gl;if(s&&(s.width<h||s.height<g||s.width*s.height>4*h*g)&&(this.freeShared(e,s),s=void 0),!s){let t=()=>y(_,h,g);s={width:h,height:g,down:t(),across:t(),blurred:t(),signature:\`\`,frosts:[],usedAt:this.frame},this.shared.set(e,s)}s.usedAt=this.frame,s.signature=o;let{width:v,height:b,down:x,across:S,blurred:C}=s,w=l.filter(e=>!e.empty),T=(e,[t,n,r,i])=>{c(_).scissor(t-e.room[0]+e.x,n-e.room[1]+e.y,r-t,i-n),_.drawArrays(_.TRIANGLES,0,3)},E=c(_);E.blend(!1),E.viewport(0,0,v,b),E.use(this.down),E.framebuffer(x.framebuffer),this.startAfresh(),E.texture(0,n.target.texture),E.uniform2f(this.uDown.uSourceSize,n.target.width,n.target.height),E.uniform1f(this.uDown.uGamma,r);for(let e of w){let t=e.cell*n.target.width/a.width;E.uniform1f(this.uDown.uCell,t),E.uniform1i(this.uDown.uTaps,Math.min(8,Math.max(1,Math.ceil(t/2)))),E.uniform2f(this.uDown.uOrigin,e.x-e.room[0],e.y-e.room[1]),T(e,e.held)}E.use(this.blur);let D=(e,t,n)=>{E.framebuffer(t.framebuffer),this.startAfresh(),E.texture(0,e.texture),_.uniform2i(this.uBlur.uAxis,+!n,+!!n);for(let e of w){let{cells:t,held:r,room:i,x:a,y:o}=e;E.uniform1i(this.uBlur.uTaps,e.taps),this.blurSigma!==e.sigma&&(_.uniform1fv(this.uBlur.uWeights,Te(e.sigma)),this.blurSigma=e.sigma);let s=a-i[0],c=o-i[1];_.uniform4i(this.uBlur.uBounds,r[0]+s,r[1]+c,r[2]+s-1,r[3]+c-1),T(e,n?t:[Math.max(t[0],r[0]),r[1],Math.min(t[2],r[2]),r[3]])}};return D(x,S,!1),D(S,C,!0),s.frosts=l.map(({cell:e,room:t,x:n,y:i})=>({texture:C.texture,uvScale:[1/(e*v),1/(e*b)],uvOffset:[(n-t[0])/v,(i-t[1])/b],gamma:r})),s.frosts}freeShared(e,t){for(let e of[t.down,t.across,t.blurred])b(this.gl,e);this.shared.delete(e)}scratchFor(e,t){let n=\`\${e}x\${t}\`,r=this.scratch.get(n);return r||(r={down:y(this.gl,e,t),across:y(this.gl,e,t)},this.scratch.set(n,r)),r}free(e,t){b(this.gl,t.blurred),this.entries.delete(e);for(let e of this.entries.values())if(e.width===t.width&&e.height===t.height)return;let n=\`\${t.width}x\${t.height}\`,r=this.scratch.get(n);r&&(b(this.gl,r.down),b(this.gl,r.across),this.scratch.delete(n))}};function Te(e){let t=/* @__PURE__ */ new Float32Array(16),n=Math.fround(Math.max(e,.01)),r=Math.fround(n*n);for(let e=1;e<=16;e+=1){let n=Math.fround(Math.fround(-.5*e*e)/r);t[e-1]=Math.exp(n)}return t}function Ee(e,t,n,r){let i=e.cell,a=e.taps,o=De(n,i,e),s=N([(o[0]-a)*i,(o[1]-a)*i,(o[2]+a)*i,(o[3]+a)*i],[0,0,r.width,r.height]),c=ne(t.valid,s);return j(c)?[0,0,0,0]:[c[0]>0?Math.ceil(c[0]/i)+a:0,c[1]>0?Math.ceil(c[1]/i)+a:0,c[2]<r.width?Math.floor(c[2]/i)-a:e.width,c[3]<r.height?Math.floor(c[3]/i)-a:e.height]}function De(e,t,n){return N([Math.floor(e[0]/t),Math.floor(e[1]/t),Math.ceil(e[2]/t),Math.ceil(e[3]/t)],[0,0,n.width,n.height])}function Oe(e,t){let n=[t];for(let t of e){if(!n.length)break;let e=[];for(let r of n)ke(r,t,e);n=e}return n}function ke(e,t,n){if(!P(e,t)){n.push(e);return}let[r,i,a,o]=e,s=Math.max(i,t[1]),c=Math.min(o,t[3]);t[1]>i&&n.push([r,i,a,t[1]]),t[3]<o&&n.push([r,t[3],a,o]),t[0]>r&&n.push([r,s,t[0],c]),t[2]<a&&n.push([t[2],s,a,c])}function Ae(e,t,n,r){let i=[];for(let[a,o,s,c]of e){let e=N([a-t,o-n,s+t,c+n],r);if(!i.length||i.length>=12)i.push(e);else for(let t of Oe(i,e))i=V(i,t)}return i}function je(e,t){for(let[n,r,i,a]of t)c(e).scissor(n,r,i-n,a-r),e.drawArrays(e.TRIANGLES,0,3)}var Me=\`// Continuous corners: a squircle at smoothing 0.8125. A corner of radius r keeps a circular arc around its middle
// and eases into each edge over a transition that reaches (1 + s) r from the corner along that
// edge. A side that is too short for its full reach gives up smoothing on that side only, so a
// capsule's ends stay a half circle while its long sides still ease in (its shoulders).
//
// The curve is drawn in polar form around the arc's centre C (r in from both edges): rho = r on
// the arc, and over a transition a cubic Hermite from the arc to the edge's tangent line, plus
// two terms fitted to the Bezier transition (within 0.03% of r for any smoothing up to 0.8125).
const float SQUIRCLE = 0.8125;
const float HALF_PI = 1.5707963;
// The transition's terms below at s = SQUIRCLE, the smoothing of nearly every corner.
const float SQUIRCLE_PA = 0.932660263;
const float SQUIRCLE_INV_SPAN = 0.757316094;
const float SQUIRCLE_ROOT = 1.28847051;
const float SQUIRCLE_M1 = 1.38235843;
const float SQUIRCLE_K1 = -0.0616609565;
const float SQUIRCLE_K2 = 0.5811269;

// A transition of smoothing s, at polar angle psi from the edge's own axis: rho / r and its
// derivative with psi. psi runs from the arc's end (pi/2 - pi/4 s) to the edge (pi/2 + atan s).
vec2 transition(float s, float psi) {
  bool squircle = abs(s - SQUIRCLE) < 1e-6;
  float pa = squircle ? SQUIRCLE_PA : HALF_PI - 0.7853982 * s;
  vec2 result = vec2(1.0, 0.0);
  if (s >= 1e-3 && psi > pa) {
    float invSpan, root, m1, k1, k2;
    if (squircle) {
      invSpan = SQUIRCLE_INV_SPAN;
      root = SQUIRCLE_ROOT;
      m1 = SQUIRCLE_M1;
      k1 = SQUIRCLE_K1;
      k2 = SQUIRCLE_K2;
    } else {
      float span = HALF_PI + atan(s) - pa;
      invSpan = 1.0 / span;
      root = sqrt(1.0 + s * s);
      m1 = s * root * span;
      float s2 = s * s;
      k1 = s2 * (-0.76417 + s * (0.00658 + s * (1.63745 - 0.77474 * s)));
      k2 = s2 * (0.29963 + s * (-0.15395 + s * (0.60184 + 0.57503 * s)));
    }
    float u = clamp((psi - pa) * invSpan, 0.0, 1.0);
    float u2 = u * u;
    float v = 1.0 - u;
    float rootMinus1 = root - 1.0;
    float hermite = 1.0 + u2 * ((3.0 - 2.0 * u) * rootMinus1 + (u - 1.0) * m1);
    float dHermite = u * (6.0 * v * rootMinus1 + (3.0 * u - 2.0) * m1);
    float bump = u2 * v * v;
    float dBump = 2.0 * u * v * v - 2.0 * u2 * v;
    float value = hermite + k1 * bump + k2 * bump * u;
    float slope = dHermite + k1 * dBump + k2 * (dBump * u + bump);
    result = vec2(value, slope * invSpan);
  }
  return result;
}

// Where a point lies against a shape: in the frame of the corner that owns it (q: the point
// measured from that corner's arc centre, r in from both edges), with the corner's smoothing
// along each of its edges.
struct Corner {
  vec2 q;
  vec2 side;
  float r;
  float sTop;
  float sSide;
  float edge;
  float span;
  // Field.r: the radius of the corner on the point's side of the centre
  float quadrant;
};

Corner cornerOf(vec2 p, vec4 box, vec4 radii, vec4 splits, float smoothing) {
  vec2 rel = p - box.xy;
  vec2 h = box.zw;
  // Each corner owns the part of the shape nearest it. Splits are precomputed per shape on the
  // CPU (0 on all sides for equal nonzero radii, proportional otherwise).
  float splitY = rel.x < 0.0 ? splits.x : splits.y;
  bool top = rel.y < splitY;
  float splitX = top ? splits.z : splits.w;
  bool left = rel.x < splitX;
  float r = left ? (top ? radii.x : radii.w) : (top ? radii.y : radii.z);
  float shareY = top ? splitY + h.y : h.y - splitY;
  float shareX = left ? splitX + h.x : h.x - splitX;
  Corner c;
  c.r = min(r, min(shareX, shareY));
  float qr = rel.x < 0.0 ? (rel.y < 0.0 ? radii.x : radii.w) : (rel.y < 0.0 ? radii.y : radii.z);
  c.quadrant = min(qr, min(h.x, h.y));
  float most = SQUIRCLE * clamp(smoothing, 0.0, 1.0);
  // Smoothing along the horizontal edge (it eases into the top or bottom) and the vertical one.
  c.sTop = c.r > 1e-3 ? clamp(shareX / c.r - 1.0, 0.0, most) : 0.0;
  c.sSide = c.r > 1e-3 ? clamp(shareY / c.r - 1.0, 0.0, most) : 0.0;
  // Measured from the owning corner, not mirrored about the middle: a corner's region can
  // reach past the middle when it is the larger of the two on its side.
  c.side = vec2(left ? -1.0 : 1.0, top ? -1.0 : 1.0);
  c.q = rel * c.side - (h - c.r);
  c.edge = max(c.q.x, c.q.y) - c.r;
  c.span = length(c.q);
  return c;
}

// The corner lies between the rays (1, -sSide) and (-sTop, 1).
bool inCurve(Corner c) {
  return c.r > 1e-3 && c.span > 1e-4 && c.q.y >= -c.sSide * c.q.x && c.q.x >= -c.sTop * c.q.y;
}

// Circular on both sides, the curve is the arc itself: rho = r, no slope.
bool circular(Corner c) {
  return c.sTop < 1e-3 && c.sSide < 1e-3;
}

// The curve in polar form around the arc's centre, at the point: rho and its slope relative to rho.
vec2 curveAt(Corner c) {
  float phi = atan(c.q.y, c.q.x);
  // The top's transition is measured from the x axis, the side's (mirrored) from the y axis.
  bool useTop = phi > 0.7853982;
  vec2 shape = transition(useTop ? c.sTop : c.sSide, useTop ? phi : HALF_PI - phi);
  return vec2(c.r * shape.x, (useTop ? shape.y : -shape.y) / shape.x);
}

// Signed distance and outward normal. Exact along the straight edges; in a corner, the distance to the
// curve along its normal, to first order, and never deeper than the nearest edge's line.
float cornerDistance(Corner c, float bezel, out vec2 normal) {
  normal = vec2(0.0, -1.0);
  float d = c.edge;
  if (inCurve(c)) {
    vec2 u = c.q / c.span;
    if (circular(c)) {
      normal = u * c.side;
      d = max(c.span - c.r, c.edge);
    } else {
      vec2 curve = curveAt(c);
      float invStretch = inversesqrt(1.0 + curve.y * curve.y);
      normal = (u - curve.y * vec2(-u.y, u.x)) * invStretch * c.side;
      d = max((c.span - curve.x) * invStretch, c.edge);
    }
  } else if (max(c.q.x, c.q.y) > 0.0) {
    // Beside one straight edge.
    normal = (c.q.x > c.q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * c.side;
  } else {
    // Along the straight edges, lean towards every edge that is nearly as close, so the bend
    // turns smoothly around tight corners instead of folding along the diagonal.
    vec2 w = exp((c.q - max(c.q.x, c.q.y)) / max(bezel * 0.35, 1.0));
    normal = normalize(w * c.side);
  }
  return d;
}

float coverage(float d) {
  // A soft pixel footprint in local units, including at fractional display scales.
  return 1.0 - smoothstep(-0.8 * uPixel, 0.8 * uPixel, d);
}

// Coverage of a thin stroke that fades from the boundary toward positive d. Average
// three nested strokes to approximate a smoothstep falloff across its width. Subtract
// the same silhouette each time so the stroke never overlaps the opposite side.
float rimCoverage(float d, float width) {
  float stroke = 0.0;
  if (d > -0.8 * uPixel && d < width + 0.8 * uPixel) {
    float inner = coverage(d - width * 0.173);
    float middle = coverage(d - width * 0.5);
    float outer = coverage(d - width * 0.827);
    stroke = max((7.0 * (inner + outer) + 16.0 * middle) / 30.0 - coverage(d), 0.0);
  }
  return stroke;
}
\`,Ne=\`#version 300 es
// The base image of one glass surface. Lifted tabs disperse this image in a second pass.
//
// Coordinates: "local" is the surface's own untransformed CSS px (0, 0 at the border box's top
// left, y down), where shapes live. The backdrop is a viewport-sized texture in screen CSS px;
// local maps to screen by the surface's current transform (a scale and an offset).
//
// Shapes come in three groups, in this order in the arrays:
//   body   [0, uBodyEnd)          glass melted together with smooth-min: bodies and buttons
//   lenses [uBodyEnd, uLensEnd)   glass above the bodies that refracts them (tab lens, thumbs)
//   pills  [uLensEnd, uPillEnd)   flat ink laid on the body under its labels (selection pill)
//
// Variants compiled from this source via #define (selected per surface by shape composition):
//   GLASS_SINGLE   1 body, 0 lenses, 0 pills (surfaces, buttons, dialogs, settled menus/selects)
//   GLASS_PILLS    1 body, 0 lenses, >=1 pills (resting tab bar / segmented)
//   GLASS_SLIDER   0 bodies, 1 slider thumb, 0 pills
//   GLASS_SWITCH   0 bodies, 1 switch toggle thumb, 0 pills
//   GLASS_BAR      1 body, 1 non-thumb lens, >=0 pills (lifted tab bar / segmented)
//   GLASS_MULTI    0 or >1 bodies, 0 lenses, 0 pills (groups, split toolbars, morphing menus)
//   GLASS_EXTENDED general fallback
//   GLASS_SHADOW   exterior of large opaque bodies without lenses
//
// Functions keep a single return and set every out parameter up front. With early returns in
// \\\`cornerDistance\\\`, D3D11's compiler (FXC) emits bytecode its own validator rejects (X8000), and
// ANGLE then compiles the variant up to three times and keeps an unoptimized one. Textures have
// no mips, so textureLod reads what texture would, without gradients inside the branches.
//
// Output is premultiplied. Inside glass it is opaque; outside, shadows and the outline are
// black with the alpha that darkens whatever is behind by the right amount, so the canvas can
// sit over the live page.
precision highp float;
precision highp int;

#ifdef GLASS_PROGRESSIVE
#define GLASS_SINGLE
#endif

#ifdef GLASS_SHADOW
#define GLASS_MULTI
#endif

#ifdef GLASS_COMPACT_BAR
#define GLASS_PILLS
float lensSelection = 0.0;
vec2 lensLabelAt;
#endif

out vec4 outColor;

uniform vec4 uFragToLocal;
// local to the backdrop's uv and to the frost's uv: uv = local * xy + zw
uniform vec4 uLocalToBackdrop;
uniform vec4 uLocalToFrost;
uniform vec4 uLocalToLowFrost;
// local CSS px per output pixel, the width of the anti-aliasing ramp
uniform float uPixel;

uniform sampler2D uBackdrop;
#ifdef GLASS_PROGRESSIVE
// xy: direction, z: peak Gaussian sigma (CSS px), w: inverse averaging gamma.
uniform vec4 uProgressiveParams;
// Coast: y is how far before its strong end the curve is complete, in CSS px.
uniform vec2 uProgressiveCurve;
// Coast: x is how deep a sliver at the strong end is, in CSS px, y how much of that there is, z how far it is on its way from there to the whole.
uniform vec3 uProgressiveSliver;
uniform vec4 uProgressiveFalloff;
uniform sampler2D uProgressive0;
uniform vec4 uLocalToProgressive0;
uniform sampler2D uProgressive1;
uniform vec4 uLocalToProgressive1;
uniform sampler2D uProgressive2;
uniform vec4 uLocalToProgressive2;
uniform sampler2D uProgressive3;
uniform vec4 uLocalToProgressive3;
uniform sampler2D uProgressive4;
uniform vec4 uLocalToProgressive4;
uniform sampler2D uProgressive5;
uniform vec4 uLocalToProgressive5;
#endif

uniform sampler2D uFrost;
uniform int uFrosted;
uniform sampler2D uLowFrost;
uniform int uLowFrosted;
uniform sampler2D uReflectionFrost;
uniform int uReflectionFrosted;
uniform vec4 uLocalToReflectionFrost;
uniform float uInvReflectionGamma;
// 1 / the gamma the frost was averaged in
uniform float uInvFrostGamma;

uniform sampler2D uLabels;
uniform int uLabeled; // 0 none, 1 native colors, 2 moving selection accent, -1 selection without labels
uniform vec4 uSelectionColor;
// Coast: how many colours the bar's words have, and each with where it ends in the texture.
uniform int uInks;
uniform vec4 uInk[8];
uniform vec4 uLabelMap;

const int MAX_SHAPES = 12;
uniform int uBodyEnd;
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
// Dominant body index and the inset past every merge and corner (GlassPass.setBodyBounds).
uniform vec2 uInterior;
uniform vec4 uBodyBounds;
#endif
uniform int uLensEnd;
uniform int uLensKind; // 0 other lens, 1 slider, 2 switch, 3 tab
uniform float uLensExpansion;
uniform vec2 uLensGive; // Coast: how far the lens is stretched, which the words in it are too
uniform int uPillEnd;
// center, half size
uniform vec4 uBox[MAX_SHAPES];
// clockwise from the top left
uniform vec4 uRadii[MAX_SHAPES];
// precomputed axis split coordinates per shape: (splitLeft, splitRight, splitTop, splitBottom)
uniform vec4 uSplits[MAX_SHAPES];
// lift, magnify, alpha, merge radius with the shapes before it in its group
uniform vec4 uShape[MAX_SHAPES];
// straight RGBA, alpha 0 for none
uniform vec4 uShapeTint[MAX_SHAPES];
uniform float uShapeLight[MAX_SHAPES];
// 0 for circular corners, 1 for continuous ones
uniform float uSmoothing[MAX_SHAPES];

// 1 for dark glass, then the rim's bend: depth it runs (CSS px), inward pull at the edge as a
// share of the corner radius, and the falloff's power
uniform vec4 uOptics;
uniform float uRimProfile;
// x: frost coverage (-1 = uniform), y: texture strength, z: texture follows coverage, w: texture style.
uniform vec4 uFrostSurface;
uniform float uTextureScale;
// The rim's red/blue split, the dimming layer between the backdrop and the glass (0..1, clear
// glass over bright content), and the shadow's alpha
uniform vec3 uParams;
// The face's tone on luma: lift, gain, curve, saturation
uniform vec4 uFace;
// Lighting: specular rims, sheen, hairline on the flanks, hairline kept at top and bottom
uniform vec4 uLighting;
uniform vec4 uReflectionTop;
uniform vec4 uReflectionBottom;
uniform vec4 uReflectionLeft;
uniform vec4 uReflectionRight;
uniform float uReflectionMaxDepth;
// Frosted glass's sharp share: in the middle, and added towards the rim
uniform vec2 uSharp;
// The light: its axis on screen (y down) and the strength of specular glass's highlight (0: none)
uniform vec2 uLight;
uniform vec4 uTint;
// Coast: 1 lays the tint on as a page does, with none of the light behind it.
uniform float uTintFlat;
// x, y, sigma, spread
uniform vec4 uShadow;
// 1: the shadow has a canvas of its own under this one (see \\\`SurfaceFrame.cast\\\`). The glass is drawn
// without it, and the shadow without the glass.
uniform float uCast;
uniform float uOpacity;

struct Field {
  float d;
  vec2 n;
  vec2 c;
  vec2 h;
  // the corner radius where the point is
  float r;
  float alpha;
  float lift;
  float magnify;
  float light;
  vec4 tint;
};

#include "corners.glsl"

Corner shapeCorner(int i, vec2 p) {
  return cornerOf(p, uBox[i], uRadii[i], uSplits[i], uSmoothing[i]);
}

// The same distance as cornerDistance, without the normal.
float shapeDistanceOnly(int i, vec2 p) {
  Corner c = shapeCorner(i, p);
  float d = c.edge;
  if (inCurve(c)) {
    if (circular(c)) {
      d = max(c.span - c.r, c.edge);
    } else {
      vec2 curve = curveAt(c);
      d = max((c.span - curve.x) * inversesqrt(1.0 + curve.y * curve.y), c.edge);
    }
  }
  return d;
}

Field shapeField(int i, vec2 p) {
  Corner c = shapeCorner(i, p);
  Field f;
  f.d = cornerDistance(c, uOptics.y, f.n);
  f.r = c.quadrant;
  f.c = uBox[i].xy;
  f.h = uBox[i].zw;
  f.lift = uShape[i].x;
  f.magnify = uShape[i].y;
  f.alpha = uShape[i].z;
  f.light = uShapeLight[i];
  f.tint = uShapeTint[i];
  return f;
}

#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
// Polynomial smooth-min. Every attribute blends with the same share, so the refraction of
// the melted shape stays continuous where two shapes meet.
float shareOf(float a, float b, float k) {
  return k > 1e-3 ? clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0) : (a <= b ? 1.0 : 0.0);
}

// A group is never empty (to > from). Keeping a single shapeField call site avoids duplicating
// the corner SDF twice in HLSL/FXC, which halves shader compile time.
Field groupField(int from, int to, vec2 p) {
  Field a;
  a.d = 1e6;
  a.n = vec2(0.0, -1.0);
  a.c = vec2(0.0);
  a.h = vec2(1.0);
  a.r = 0.0;
  a.alpha = 0.0;
  a.lift = 0.0;
  a.magnify = 1.0;
  a.light = 0.0;
  a.tint = vec4(0.0);
  for (int i = from; i < to; i += 1) {
    Field b = shapeField(i, p);
    if (i == from) {
      a = b;
    } else {
      float k = uShape[i].w;
      float s = shareOf(a.d, b.d, k);
      a.d = mix(b.d, a.d, s) - k * s * (1.0 - s);
      a.n = mix(b.n, a.n, s);
      a.c = mix(b.c, a.c, s);
      a.h = mix(b.h, a.h, s);
      a.r = mix(b.r, a.r, s);
      a.alpha = mix(b.alpha, a.alpha, s);
      a.lift = mix(b.lift, a.lift, s);
      a.magnify = mix(b.magnify, a.magnify, s);
      a.light = mix(b.light, a.light, s);
      a.tint = mix(b.tint, a.tint, s);
    }
  }
  float length2 = dot(a.n, a.n);
  a.n = length2 > 1e-8 ? a.n * inversesqrt(length2) : vec2(0.0, -1.0);
  return a;
}

float groupDistance(int from, int to, vec2 p) {
  float a = 1e6;
  for (int i = from; i < to; i += 1) {
    float b = shapeDistanceOnly(i, p);
    if (i == from) {
      a = b;
    } else {
      float k = uShape[i].w;
      float s = shareOf(a, b, k);
      a = mix(b, a, s) - k * s * (1.0 - s);
    }
  }
  return a;
}
#endif

#include "lighting.glsl"

#if !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
// The frost as stored, in its averaging gamma.
vec3 frostAt(vec2 local) {
  return textureLod(uFrost, local * uLocalToFrost.xy + uLocalToFrost.zw, 0.0).rgb;
}

vec3 lowFrostAt(vec2 local) {
  return textureLod(uLowFrost, local * uLocalToLowFrost.xy + uLocalToLowFrost.zw, 0.0).rgb;
}

#ifdef GLASS_PROGRESSIVE
// Match PROGRESSIVE_SIGMAS in frost.ts. Interpolate neighbouring Gaussian levels
// in variance space so the local kernel retains the target second moment.
// This is not an opacity ramp between an unblurred and maximally blurred copy.
const float progressSigma[7] = float[7](0.0, 1.5, 3.5, 7.0, 14.0, 24.0, 32.0);
vec3 progressiveTap(int level, vec2 local) {
  vec3 color;
  if (level == 0) color = pow(sharpAt(local), vec3(1.0 / uProgressiveParams.w));
  else if (level == 1) color = textureLod(uProgressive0, local * uLocalToProgressive0.xy + uLocalToProgressive0.zw, 0.0).rgb;
  else if (level == 2) color = textureLod(uProgressive1, local * uLocalToProgressive1.xy + uLocalToProgressive1.zw, 0.0).rgb;
  else if (level == 3) color = textureLod(uProgressive2, local * uLocalToProgressive2.xy + uLocalToProgressive2.zw, 0.0).rgb;
  else if (level == 4) color = textureLod(uProgressive3, local * uLocalToProgressive3.xy + uLocalToProgressive3.zw, 0.0).rgb;
  else if (level == 5) color = textureLod(uProgressive4, local * uLocalToProgressive4.xy + uLocalToProgressive4.zw, 0.0).rgb;
  else color = textureLod(uProgressive5, local * uLocalToProgressive5.xy + uLocalToProgressive5.zw, 0.0).rgb;
  return color;
}

// Coast: \\\`depth\\\` is how much of the way the curve takes, up to its strong end. 0 is all of it.
float progressivePosition(vec2 local, vec2 halfSize, float depth) {
  vec2 axis = uProgressiveParams.xy;
  float extent = max(dot(abs(axis), halfSize), 1.0);
  float way = max(2.0 * extent - uProgressiveCurve.y, 1.0);
  float over = depth > 0.0 ? depth : way;
  return clamp((dot(local, axis) + extent - way + over) / over, 0.0, 1.0);
}

// Coast: the opacity left by the falloff towards each side (left, top, right, bottom), on the curve of the blur.
float progressiveFalloffAt(vec2 local, vec2 halfSize) {
  float depth = 2.0 * max(dot(abs(uProgressiveParams.xy), halfSize), 1.0);
  vec4 from = vec4(local + halfSize, halfSize - local);
  vec4 sides = mix(vec4(1.0), clamp(from / max(uProgressiveFalloff * depth, 1.0), 0.0, 1.0), step(1e-4, uProgressiveFalloff));
  sides = smoothstep(0.0, 1.0, sides / mix(vec4(exp2(2.0 * uProgressiveCurve.x)), vec4(1.0), sides));
  return sides.x * sides.y * sides.z * sides.w;
}

float progressiveRampAt(float t) {
  // Move the midpoint without moving the endpoints. The smoothstep keeps
  // both ends flat regardless of the bias of the monotonic remapping.
  float gain = exp2(2.0 * uProgressiveCurve.x);
  float ramp = t / mix(gain, 1.0, t);
  return smoothstep(0.0, 1.0, ramp);
}

float progressiveSigmaAt(vec2 local, vec2 halfSize) {
  float ramp = progressiveRampAt(progressivePosition(local, halfSize, 0.0));
  if (uProgressiveSliver.x > 0.0)
    ramp = mix(uProgressiveSliver.y * progressiveRampAt(progressivePosition(local, halfSize, uProgressiveSliver.x)), ramp, uProgressiveSliver.z);
  return uProgressiveParams.z * ramp;
}

vec3 progressiveAt(vec2 local, float sigma) {
  int next = sigma <= 1.5 ? 1 : sigma <= 3.5 ? 2 : sigma <= 7.0 ? 3 : sigma <= 14.0 ? 4 : sigma <= 24.0 ? 5 : 6;
  float variance = sigma * sigma;
  float lo = progressSigma[next - 1] * progressSigma[next - 1];
  float hi = progressSigma[next] * progressSigma[next];
  float weight = clamp((variance - lo) / (hi - lo), 0.0, 1.0);

  // Round the slope change where two interpolation segments meet. Away from a
  // join this still costs two taps; at a join use three nonnegative weights
  // that preserve the target variance without ringing around hard edges.
  int knot = weight < 0.5 ? next - 1 : next;
  if (knot > 0 && knot < 6) {
    float center = progressSigma[knot] * progressSigma[knot];
    float before = progressSigma[knot - 1] * progressSigma[knot - 1];
    float after = progressSigma[knot + 1] * progressSigma[knot + 1];
    float maximum = uProgressiveParams.z * uProgressiveParams.z;
    // The following texture is only bound if the requested ramp passes this knot.
    float span = min(0.25 * min(center - before, after - center), maximum - center);
    float x = variance - center;
    if (span > 0.0 && abs(x) < span) {
      float right = (x + span) * (x + span) / (4.0 * span);
      float lower = (right - x) / (center - before);
      float upper = right / (after - center);
      vec3 rounded = lower * progressiveTap(knot - 1, local)
        + (1.0 - lower - upper) * progressiveTap(knot, local)
        + upper * progressiveTap(knot + 1, local);
      return pow(rounded, vec3(uProgressiveParams.w));
    }
  }

  vec3 value = weight >= 1.0 ? progressiveTap(next, local) : progressiveTap(next - 1, local);
  if (weight > 0.0 && weight < 1.0) value = mix(value, progressiveTap(next, local), weight);
  return pow(value, vec3(uProgressiveParams.w));
}

#endif

vec3 behindAt(vec2 local) {
  vec3 seen;
  if (uFrosted == 1) seen = pow(frostAt(local), vec3(uInvFrostGamma));
  else seen = sharpAt(local);
  return seen;
}

// The face's tone: a milky lift of the darks and a gain on luma, then saturation around the
// toned luma. Clear glass is the identity.
vec3 face(vec3 seen) {
  if (all(equal(uFace, vec4(0.0, 1.0, 0.0, 1.0)))) return seen;
  float l = dot(seen, LUMA);
  float tl = uFace.x + l * (uFace.y - uFace.z * l);
  // Recover subtle colors lost to frost, easing off on vivid pixels before channels clip.
  float chroma = max(max(seen.r, seen.g), seen.b) - min(min(seen.r, seen.g), seen.b);
  float chromaCompression = uFace.x > 0.0 ? 1.0 - 0.38 * smoothstep(0.12, 0.72, chroma) : 1.0;
  float saturation = uFace.w * chromaCompression;
  return clamp(vec3(tl) + (seen - vec3(l)) * saturation, 0.0, 1.0);
}

// Colored glass keeps some of the light and dark of what is behind it.
vec3 tinted(vec3 seen, vec4 tint) {
  float l = dot(seen, LUMA);
  return mix(seen, clamp(tint.rgb * mix(0.75 + 0.5 * l, 1.0, uTintFlat), 0.0, 1.0), tint.a);
}
#endif

// Circular cross section shared by the glass material and displacement maps.
float lensProfile(float within, float band) {
  float t = clamp(within / max(band, 1e-4), 0.0, 1.0);
  return 1.0 - sqrt(t * (2.0 - t));
}

// MaterialView applies the inner refraction to the already warped backdrop.
// A normal displacement advances the depth seen by the next map.
vec2 thumbRefraction(vec2 normal, float within, float size, float lift, bool toggle) {
  float inner = min(60.0, 0.3 * size) * lift * lensProfile(within, min(20.0, 0.18 * size) * lift);
  float below = toggle ? (50.0 - 41.0 * uLensExpansion) * lensProfile(within + inner, 36.0) : 0.0;
  return normal * (below * lift - inner);
}

// How far the rim pulls a point inward, at \\\`within\\\` px inside an edge of corner radius \\\`radius\\\`.
float rimPull(float within, float radius) {
  float band = clamp(uOptics.y, 1.0, radius);
  float depth = clamp(within / band, 0.0, 1.0);
  if (uOptics.w == 0.0) {
    float stock = lensProfile(within, band);
    if (uRimProfile != 0.0 && stock > 0.0) {
      // Lift the middle of the roll gently; leave its first and last samples fixed.
      float alternative = uRimProfile < 0.0
        ? stock + 0.65 * stock * (1.0 - stock)
        : pow(stock, 2.4);
      stock = mix(stock, alternative, abs(uRimProfile));
    }
    return radius * uOptics.z * stock;
  }
  // Past the band the pull is pow(0, falloff) = 0 (falloff >= 0.5): the whole interior.
  return depth < 1.0 ? radius * uOptics.z * pow(1.0 - depth, uOptics.w) : 0.0;
}

#if !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
bool selectionBar() {
  return uLabeled == 2 || uLabeled == -1;
}

// The press lights the whole tab bar, while tabLift follows the lens alone.
// Keep fine strokes visible as they pass from the track into the lens.
float sharpShare(float rim, float light, float tabLift) {
  float detail = 0.08 * tabLift;
  if (selectionBar()) detail = max(detail, light * (0.10 + 0.02 * tabLift));
  return clamp(uSharp.x + uSharp.y * rim, detail, 1.0);
}

float pressLight(float light, float tabLift) {
  float dark = selectionBar() ? mix(0.14, 0.22, tabLift) : 0.18;
  return light * (uOptics.x > 0.5 ? dark : 0.3);
}

// Gather incident color along the outward normal, independent of the specular
// light axis. Regular glass already has a low-pass view of the scene. Average
// in its stored gamma and decode once. On clear glass spread the taps across
// a narrow fan so individual strokes have less influence.
vec3 ambientFrostAt(vec2 local) {
  if (uReflectionFrosted == 1) {
    return textureLod(uReflectionFrost, local * uLocalToReflectionFrost.xy + uLocalToReflectionFrost.zw, 0.0).rgb;
  }
  return frostAt(local);
}

vec3 ambientRim(vec3 lit, vec2 p, Field f, float baseDepth) {
  // Full control on flat edges; squared normal weights blend smoothly around corners.
  vec4 vertical = f.n.y < 0.0 ? uReflectionTop : uReflectionBottom;
  vec4 horizontal = f.n.x < 0.0 ? uReflectionLeft : uReflectionRight;
  vec4 settings = mix(horizontal, vertical, f.n.y * f.n.y);
  vec2 edge = p - f.d * f.n;
  float within = max(-f.d, 0.0);
  float band = BEVEL * settings.z;
  float depth = min(baseDepth * settings.w, 0.6 * min(f.h.x, f.h.y));
  float bevel = rimCoverage(-f.d, band) / max(coverage(f.d), 1e-4);
  float wash = depth > 0.0 ? max(0.0, 1.0 - within / depth) : 0.0;
  vec2 offset = (edge - f.c) / max(f.h, vec2(1.0));
  float lateral = dot(offset, vec2(-f.n.y, f.n.x));
  float glint = 1.0 - smoothstep(0.0, 0.75, abs(lateral));
  float weight = dot(vec2((0.66 + 0.20 * glint) * bevel, 0.30 * wash * wash), settings.xy);
  if (weight <= 0.0) return lit;
  vec2 ray = f.n * REFLECTION_REACH;
  vec3 nearby;
  bool filtered = uReflectionFrosted == 1 || uFrosted == 1;
  float invGamma = uReflectionFrosted == 1 ? uInvReflectionGamma : uInvFrostGamma;
  if (filtered) {
    // The far tap counts in full: a glow a finger's width away still lights the rim.
    vec3 far = ambientFrostAt(edge + ray);
    nearby = max(0.42 * ambientFrostAt(edge + ray * 0.33) + 0.34 * ambientFrostAt(edge + ray * 0.66) + 0.24 * far, 0.62 * far);
    nearby = pow(nearby, vec3(invGamma));
  } else {
    vec2 side = vec2(-ray.y, ray.x) * 0.10;
    nearby = 0.24 * sharpAt(edge + ray * 0.24 - side)
           + 0.22 * sharpAt(edge + ray * 0.40 + side)
           + 0.20 * sharpAt(edge + ray * 0.57)
           + 0.18 * sharpAt(edge + ray * 0.76 - side)
           + 0.16 * sharpAt(edge + ray * 0.98 + side);
  }
  // Only brighter, chromatic surroundings spill onto the face. Suppress
  // neutral text and stop a uniform wallpaper lighting itself twice.
  vec3 local = uReflectionFrosted == 1 ? pow(ambientFrostAt(edge), vec3(invGamma)) : behindAt(edge);
  float chroma = max(nearby.r, max(nearby.g, nearby.b)) - min(nearby.r, min(nearby.g, nearby.b));
  vec3 delta = max(nearby - local, vec3(0.0));
  float peak = max(delta.r, max(delta.g, delta.b));
  // Lift dim colors without changing their hue. Clear glass has no low-pass
  // texture to smooth small bright details, so keep its response gentler.
  float gain = filtered ? inversesqrt(0.05 + peak) : 0.55;
  vec3 spill = delta * (gain * smoothstep(0.008, 0.075, chroma));
  return lit + (1.0 - lit) * spill * weight;
}

float surfaceHash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float surfaceNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfaceHash(i), surfaceHash(i + vec2(1, 0)), f.x),
             mix(surfaceHash(i + vec2(0, 1)), surfaceHash(i + vec2(1)), f.x), f.y);
}

float cloudDensity(vec2 local, float veil) {
  return mix(veil, surfaceNoise(local / 15.0 + vec2(13.1, 3.4)), 0.30);
}

float frostCoverage(vec2 local, float within, vec2 halfSize) {
  float progress = uFrostSurface.x;
  if (progress >= 1.0) return 1.0;
  if (progress <= 0.0) return 0.0;

  float depth = clamp(within / max(min(halfSize.x, halfSize.y), 1.0), 0.0, 1.0);
  // First finish the irregular edge veil. Only then does the centre begin to fill.
  float veil = surfaceNoise(local / 34.0 + vec2(4.3, 8.1));
  float cloud = cloudDensity(local, veil);
  const float edgePhaseEnd = 0.23;
  float edgePhase = smoothstep(0.0, edgePhaseEnd, progress);
  float edgeWidth = (0.24 + 0.30 * progress) * mix(0.76, 1.20, cloud);
  float edge = 1.0 - smoothstep(0.012, edgeWidth, depth);
  float edgeCover = 0.65 * edgePhase * edge * mix(0.85, 1.0, cloud);

  float middle = clamp((progress - edgePhaseEnd) / (1.0 - edgePhaseEnd), 0.0, 1.0);
  float arrival = clamp(0.39 * depth + 0.67 * smoothstep(0.17, 0.83, cloud), 0.0, 1.0);
  const float feather = 0.24;
  float reach = mix(-feather, 1.0 + feather, middle);
  float cover = 1.0 - smoothstep(reach - feather, reach + feather, arrival);
  // A faint precursor uses the same cloud field instead of laying a uniform white band.
  float mist = 0.105 * smoothstep(0.0, 0.24, middle) * mix(0.23, 1.0, cloud);
  return 1.0 - (1.0 - edgeCover) * (1.0 - mist) * (1.0 - cover);
}

vec2 glassTextureOffset(vec2 local, float style) {
  if (style < 1.5) {
    // Satin scatters fine detail in many small directions.
    return 5.2 * (vec2(surfaceNoise(local / 3.4 + vec2(19.4, 7.3)),
                       surfaceNoise(local / 3.4 + vec2(7.8, 20.5))) - 0.5);
  }
  if (style < 2.5) {
    // Cylindrical vertical flutes. A second harmonic carves a narrower edge into each rib.
    float phase = 6.2831853 * local.x / 13.0;
    return vec2(7.8 * sin(phase) + 1.7 * sin(2.0 * phase), 0.0);
  }
  if (style < 3.5) {
    // Jittered, rounded dimples. The footprint vanishes before its cell boundary.
    vec2 uv = local / 22.0;
    vec2 cell = floor(uv);
    vec2 center = 0.5 + 0.19 * (vec2(surfaceHash(cell + vec2(10.0, 9.0)),
                                    surfaceHash(cell + vec2(21.0, 5.0))) - 0.5);
    vec2 d = fract(uv) - center;
    d.y *= 1.12;
    float radius = mix(0.28, 0.40, surfaceHash(cell));
    float m = 1.0 - smoothstep(0.0, radius, length(d));
    vec2 underlay = vec2(surfaceNoise(local / 12.0 + vec2(6.0, 3.1)),
                         surfaceNoise(local / 12.0 + vec2(3.0, 17.1))) - 0.5;
    return d * (100.0 * m * m) + 3.6 * underlay;
  }
  if (style < 4.5) {
    // Broad waves flow through one another along different axes, like rolled water glass.
    vec2 warped = local + 7.0 * vec2(sin(local.y / 39.0), sin(local.x / 47.0));
    float a = dot(warped, vec2(0.091, 0.065));
    float b = dot(warped, vec2(-0.052, 0.102)) + 0.8;
    return 7.5 * sin(a) * vec2(0.81, 0.58) + 6.0 * sin(b) * vec2(-0.45, 0.89);
  }
  if (style < 5.5) {
    // Two perpendicular reeded faces form a regular grid of little optical pillows.
    vec2 phase = 6.2831853 * local / vec2(15.0, 19.0);
    return vec2(6.8, 6.0) * sin(phase) + 1.35 * sin(2.0 * phase);
  }
  if (style < 6.5) {
    // Sparse, trapped seeds act like tiny lenses. Most of the glass between seeds is clear.
    vec2 uv = local / 17.0;
    vec2 cell = floor(uv);
    float seed = surfaceHash(cell + vec2(45.1, 8.9));
    vec2 center = 0.5 + 0.38 * (vec2(surfaceHash(cell + vec2(11.2, 13.0)),
                                    surfaceHash(cell + vec2(31.0, 24.2))) - 0.5);
    vec2 d = fract(uv) - center;
    d.y *= mix(0.86, 1.62, seed);
    float r = mix(0.14, 0.29, seed);
    float bump = 1.0 - smoothstep(0.0, r, length(d));
    return step(0.36, seed) * (200.0 * bump * bump) * d;
  }
  if (style < 7.5) {
    // Broken vertical rivulets start and stop independently.
    float x = local.x / 19.0;
    float column = floor(x);
    float seed = surfaceHash(vec2(column, 1.8));
    float xline = fract(x) - 0.5 - 0.25 * (seed - 0.5)
                - 0.12 * sin(local.y / 32.0 + 9.0 * seed);
    float y = local.y / mix(55.0, 112.0, seed) + 7.0 * seed;
    float taper = smoothstep(0.04, 0.25, fract(y)) * (1.0 - smoothstep(0.66, 0.97, fract(y)));
    float rib = 1.0 - smoothstep(0.02, 0.27, abs(xline));
    return vec2(83.0 * xline, 1.6 * sin(y * 6.2831853)) * taper * rib * rib;
  }
  if (style < 8.5) {
    // Alternating diagonal facets displace the artwork in planar steps with soft joins.
    vec2 grid = vec2(dot(local, vec2(0.73, 0.68)), dot(local, vec2(-0.68, 0.73)));
    vec2 facet = 2.0 * smoothstep(vec2(-0.20), vec2(0.20), sin(grid / vec2(4.6, 5.6))) - 1.0;
    return 6.8 * facet.x * vec2(0.73, 0.68) + 3.8 * facet.y * vec2(-0.68, 0.73);
  }
  if (style < 9.5) {
    // Glue-chip: static, asymmetric fronds formed from short, angled facets.
    vec2 uv = local / 41.0;
    vec2 cell = floor(uv);
    float seed = surfaceHash(cell + vec2(21.3, 5.1));
    float turn = 2.3 * seed - 1.1;
    vec2 grain = vec2(cos(turn), sin(turn));
    vec2 tangent = vec2(-grain.y, grain.x);
    vec2 q = (fract(uv) - vec2(0.47, 0.52)) * 41.0;
    float along = dot(q, grain);
    float across = dot(q, tangent) + 1.7 * sin(along * 0.16 + seed);
    float tine = sin((along - 0.83 * abs(across)) * (0.73 + 0.38 * seed));
    float chip = 2.0 * smoothstep(-0.40, 0.40, tine) - 1.0;
    float taper = (1.0 - smoothstep(1.0, 11.0, abs(across))) *
                  (1.0 - smoothstep(9.0, 18.0, abs(along)));
    vec2 cellEdge = 0.5 - abs(fract(uv) - 0.5);
    taper *= smoothstep(0.0, 0.13, min(cellEdge.x, cellEdge.y));
    return chip * taper * (5.8 * grain + 2.9 * sign(across) * tangent);
  }
  if (style < 10.5) {
    // Linen: fine warp and weft alternately rise then disappear under each other.
    vec2 uv = local / vec2(5.6, 6.6);
    uv += 0.10 * vec2(surfaceNoise(local / 23.0), surfaceNoise(local / 24.0 + 18.0));
    vec2 phase = 6.2831853 * uv;
    vec2 strand = sin(phase);
    float weave = cos(phase.x * 0.5) * cos(phase.y * 0.5);
    return strand * vec2(1.95 + 0.95 * weave, 1.72 - 0.88 * weave) +
           0.43 * sin(phase * 2.0);
  }
  // Cast glass: a few broad irregular optical planes meet at softened seams.
  vec2 uv = local / 51.0;
  vec2 cell = floor(uv);
  vec2 f = fract(uv);
  vec2 first = cell, second = cell;
  float d1 = 4.0, d2 = 4.0;
  for (int j = -1; j <= 1; ++j) {
    for (int i = -1; i <= 1; ++i) {
      vec2 tile = vec2(float(i), float(j));
      vec2 seed = cell + tile;
      vec2 pivot = 0.22 + 0.56 * vec2(surfaceHash(seed + vec2(9.7, 12.3)),
                                      surfaceHash(seed + vec2(20.2, 3.4)));
      vec2 delta = tile + pivot - f;
      float d = dot(delta, delta);
      if (d < d1) { d2 = d1; second = first; d1 = d; first = seed; }
      else if (d < d2) { d2 = d; second = seed; }
    }
  }
  vec2 slopeA = vec2(surfaceHash(first + vec2(7.1, 22.0)), surfaceHash(first + vec2(30.0, 1.1))) - 0.5;
  vec2 slopeB = vec2(surfaceHash(second + vec2(7.1, 22.0)), surfaceHash(second + vec2(30.0, 1.1))) - 0.5;
  float seam = 0.5 + 0.5 * smoothstep(0.0, 0.19, d2 - d1);
  return 18.5 * mix(slopeB, slopeA, seam);
}

vec3 bodyColor(vec2 p, Field f, float tabLift) {
  float within = max(-f.d, 0.0);
  float halfMin = min(f.h.x, f.h.y);
  float radius = max(uOptics.w == 0.0 ? halfMin : min(f.r, halfMin), 1.0);
  float pull = rimPull(within, radius);
  float spread = uParams.x * pull / max(radius * uOptics.z, 1e-3);
  vec2 shift = -f.n * pull;
  vec2 at = f.c + (p - f.c) / max(f.magnify, 1e-3);
  vec2 surfaceLocal = p - f.c;
  bool textureActive = uFrostSurface.y > 0.0 && uFrostSurface.w > 0.5;
  bool follows = textureActive && uFrostSurface.z > 0.5;
  float cover = uFrostSurface.x >= 0.0 && (uFrosted == 1 || follows)
    ? frostCoverage(surfaceLocal, within, f.h) : 1.0;
  float frosted = uFrosted == 1 ? cover : 0.0;
  float textureStrength = uFrostSurface.y * (follows ? cover : 1.0);
  if (textureActive && textureStrength > 0.0) {
    float style = uFrostSurface.w;
    // Strong periodic refraction needs earlier filtering at fine pitches. At native and larger
    // sizes the same strength setting still uses the full displacement.
    bool sharpRibs = abs(style - 2.0) < 0.5 || abs(style - 5.0) < 0.5 || abs(style - 8.0) < 0.5;
    bool fineGrain = style < 1.5 || abs(style - 10.0) < 0.5;
    float fade = sharpRibs ? 2.75 : fineGrain ? 3.0 : 7.0;
    float quality = 1.0 - smoothstep(1.0, fade, uPixel / uTextureScale);
    vec2 textureLocal = surfaceLocal / uTextureScale;
    float amplitude = uFrostSurface.w < 1.5 ? mix(0.38, 1.0, frosted) : 1.0;
    at += glassTextureOffset(textureLocal, uFrostSurface.w) * (textureStrength * quality * amplitude);
    if (uFrostSurface.w < 1.5) {
      float satin = surfaceNoise(textureLocal / 5.0 + vec2(2.8, 30.1));
      frosted *= 1.0 - 0.21 * textureStrength * quality * smoothstep(0.3, 0.84, satin);
    }
  }
  vec2 green = at + shift;
  vec2 red = at + shift * (1.0 - spread);
  vec2 blue = at + shift * (1.0 + spread);
  vec3 seen;
#ifdef GLASS_PROGRESSIVE
  bool progressive = uProgressiveParams.z > 0.0;
  if (progressive) {
    float sigma = progressiveSigmaAt(surfaceLocal, f.h);
    seen = spread <= 1e-3 ? progressiveAt(green, sigma)
      : vec3(progressiveAt(red, sigma).r, progressiveAt(green, sigma).g, progressiveAt(blue, sigma).b);
  } else
#else
  const bool progressive = false;
#endif
  if (spread <= 1e-3) {
    seen = behindAt(green);
  } else if (uFrosted == 1) {
    seen = pow(vec3(frostAt(red).r, frostAt(green).g, frostAt(blue).b), vec3(uInvFrostGamma));
  } else {
    seen = vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b);
  }
  if (!progressive && uFrosted == 1) {
    // Part of the sharp backdrop shows through the frost, most at the rim, so the bend reads.
    float rim = pull / max(radius * uOptics.z, 1e-3);
    float share = sharpShare(rim, f.light, tabLift);
    if (share > 1e-3) {
      vec3 sharp = spread > 1e-3
        ? vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b)
        : sharpAt(green);
      seen = mix(seen, sharp, share);
    }
  }
  if (!progressive && uFrosted == 1 && frosted < 1.0) {
    vec3 low;
    if (uLowFrosted == 1) {
      // The same cached Gaussian blur used for the dense patches, at the lower endpoint.
      low = pow(spread > 1e-3
        ? vec3(lowFrostAt(red).r, lowFrostAt(green).g, lowFrostAt(blue).b)
        : lowFrostAt(green), vec3(uInvFrostGamma));
    } else {
      low = spread > 1e-3
        ? vec3(sharpAt(red).r, sharpAt(green).g, sharpAt(blue).b)
        : sharpAt(green);
    }
    seen = mix(low, seen, frosted);
  }
  seen = face(seen * (1.0 - uParams.y));
  // Regular glass samples both sides of the contour in its outermost point.
  if (!progressive && uOptics.w == 0.0 && uFace.x > 0.0 && within < 1.0) {
    float outer = max(16.0, halfMin * 0.5) * lensProfile(within, max(16.0, halfMin * 0.4));
    seen = mix(seen, behindAt(at + f.n * outer), 0.6 * (1.0 - within));
  }
  if (uTint.a > 0.0) seen = tinted(seen, uTint);
  if (f.tint.a > 0.0) seen = tinted(seen, f.tint);
  seen += (1.0 - seen) * pressLight(f.light, tabLift);
  vec3 lit = finish(seen, f.n, f.d);
  if (uReflectionMaxDepth > 0.0 && within < uReflectionMaxDepth + uPixel) {
    lit = ambientRim(lit, p, f, mix(5.0, 12.0, uReflectionFrosted == 1 ? 1.0 : frosted));
  }
  // The lens compresses the bar's hairline into a much smaller footprint.
  return mix(lit, seen, 0.22 * tabLift);
}

#if defined(GLASS_PILLS) || defined(GLASS_BAR) || defined(GLASS_EXTENDED)
vec4 pillsAt(vec2 p, out float selected) {
  selected = 0.0;
  vec4 sum = vec4(0.0);
#if defined(GLASS_PILLS) && !defined(GLASS_COMPACT_BAR)
  const int firstPill = 1;
#else
  int firstPill = uLensEnd;
#endif
  for (int i = firstPill; i < uPillEnd; i += 1) {
    // A pill has no shadow or hairline. Its distance is at least the distance
    // outside its box, so beyond the AA ramp it contributes neither ink nor selection.
    vec2 outside = abs(p - uBox[i].xy) - uBox[i].zw;
    if (max(outside.x, outside.y) > 0.8 * uPixel + 0.0625) continue;
    float mask = coverage(shapeDistanceOnly(i, p));
    float c = mask * uShape[i].z;
    if (c <= 0.0) continue;
    // A hover pill, when present, precedes the selection. Only the selection
    // changes the ink. Its mask remains solid during the glass handoff.
    if (i == uPillEnd - 1) selected = mask;
    vec4 tint = uShapeTint[i].a > 0.0 ? uShapeTint[i] : (uOptics.x > 0.5 ? vec4(1.0, 1.0, 1.0, 0.12) : vec4(0.0, 0.0, 0.0, 0.075));
    // The same ink whether the bar's labels are in the glass or on the page, which can change hands.
    if (selectionBar() && uShapeTint[i].a == 0.0 && uOptics.x > 0.5)
      tint = vec4(0.0, 0.0, 0.0, 0.34);
    // On light glass the pill is a touch lighter at the top, like a lit groove.
    float lift = uOptics.x > 0.5 ? 1.0 : 1.0 + 0.17 * clamp(-(p.y - uBox[i].y) / max(uBox[i].w, 1.0), -1.0, 1.0);
    vec4 ink = vec4(clamp(tint.rgb * lift, 0.0, 1.0) * tint.a, tint.a) * c;
    sum = ink + sum * (1.0 - ink.a);
  }
  return sum;
}
#endif

vec3 labelOver(vec3 body, vec2 uv, float selected) {
  vec4 label = textureLod(uLabels, uv, 0.0);
  if (uLabeled == 2) {
    vec3 ink = uSelectionColor.rgb;
    for (int i = 0; i < uInks; i++) {
      ink = uInk[i].rgb;
      if (uv.x < uInk[i].w) break;
    }
    if (uOptics.x > 0.5) ink = min(vec3(1.0), ink + 0.62 * max(body - 0.06, vec3(0.0)));
    // Coast: its alpha is how much of the ink a label has at rest. Chosen, it has all of it.
    float whole = min(1.0, label.a / max(uSelectionColor.a, 0.01));
    label = mix(label, vec4(ink * whole, whole), selected);
  }
  return label.rgb + body * (1.0 - label.a);
}

#if defined(GLASS_BAR) || defined(GLASS_EXTENDED) || defined(GLASS_COMPACT_BAR)
// The glass and the selected content each sample a different pair of
// nested displacement maps. The 36pt backdrop is fixed to the page.
vec2 tabRay(vec2 p, vec2 n, float within, float size, float lift, out float spread) {
  float curve = lensProfile(within, min(0.1 * size, 20.0) * lift);
  float inner = min(60.0, 0.15 * size) * lift * curve;
  float below = 9.0 * uLensExpansion * lensProfile(within + inner, 36.0);
  spread = 0.05 + (0.15 + 0.75 * uPixel) * curve;
  return p + n * (below * lift - inner);
}

vec2 tabContent(vec2 p, vec2 n, float within, float size, float lift, vec2 center, float magnify) {
  float material = 0.2 * size * lift * lensProfile(within, 0.16 * size);
  float content = 17.5 * lift * lensProfile(within + material, 11.2);
  return center + (p - n * (material + content) - center) / max(magnify * uLensGive, vec2(1e-3));
}

// Where the lens clears the track, the far edge catches a soft reflection
// opposite the light. Leave the track and the label out of this reflection.
vec3 lensBackdrop(vec2 p, vec2 n, float tabLift) {
  float light = 0.65 * uLighting.y * tabLift * max(-dot(n, uLight), 0.0);
  return mix(sharpAt(p), vec3(1.0), light);
}
#endif

float shadowAt(vec2 p) {
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
  float castDistance = shapeDistanceOnly(0, p - uShadow.xy) - uShadow.w;
#else
  float castDistance = groupDistance(0, uBodyEnd, p - uShadow.xy) - uShadow.w;
#endif
  return uShadow.z > 0.0 ? 1.0 - gaussianEdge(castDistance / uShadow.z) : coverage(castDistance);
}

// The alpha of the shadow as it lies under the glass, were it whole.
float castAt(vec2 p) {
  return uParams.z > 0.0 ? uParams.z * shadowAt(p) * uShape[0].z : 0.0;
}

// Deep, opaque interiors have no pull, lighting, hairline or shadow. Labels
// and pills are still composited by groundAt at the same local sample position.
vec3 interiorAt(int core, vec2 p, float tabLift) {
  vec2 at = uBox[core].xy + (p - uBox[core].xy) / max(uShape[core].y, 1e-3);
#ifdef GLASS_PROGRESSIVE
  bool progressive = uProgressiveParams.z > 0.0;
  vec3 body = progressive ? progressiveAt(at, progressiveSigmaAt(p - uBox[core].xy, uBox[core].zw)) : behindAt(at);
#else
  const bool progressive = false;
  vec3 body = behindAt(at);
#endif
  if (!progressive && uFrosted == 1) {
    float share = sharpShare(0.0, uShapeLight[core], tabLift);
    if (share > 1e-3) body = mix(body, sharpAt(at), share);
  }
  body = face(body * (1.0 - uParams.y));
  if (uTint.a > 0.0) body = tinted(body, uTint);
  if (uShapeTint[core].a > 0.0) body = tinted(body, uShapeTint[core]);
  body += (1.0 - body) * pressLight(uShapeLight[core], tabLift);
  return body;
}

vec4 groundAt(vec2 p, bool includeLabels, float spread, float tabLift) {
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  if (uBodyEnd <= 0) return vec4(0.0);
#endif
  vec3 body = vec3(0.0);
  float cover = 0.0;
  float dark = 0.0;
  // A lone body's distance is never less than how far the point is outside its box.
  vec2 outBox = abs(p - uBox[0].xy) - uBox[0].zw;
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  float safeD = max(max(SHADE_DEPTH, uOptics.y), uReflectionMaxDepth + uPixel) + 0.0625;
  bool uniformFace = uFrostSurface.x < 0.0 && (uFrostSurface.y <= 0.0 || uFrostSurface.w < 0.5);
#if defined(GLASS_MULTI) || defined(GLASS_EXTENDED)
  // Past all corner radii both components of c.q are negative, so d = c.edge.
  // Leave the entire AA footprint clear, including the spread of a refracted ray.
  int core = int(uInterior.x);
  vec2 inBox = uBox[core].zw - abs(p - uBox[core].xy);
  float inset = max(uInterior.y, 0.8 * uPixel + spread) + 0.0625;
  if (uniformFace && uShape[core].z >= 1.0 && min(inBox.x, inBox.y) > max(safeD, inset)) {
    body = interiorAt(core, p, tabLift);
    cover = 1.0;
  }
#else
  vec2 inBox = -outBox;
  if (uniformFace && uShape[0].z >= 1.0 && min(inBox.x, inBox.y) > safeD) {
    float rMax = max(max(uRadii[0].x, uRadii[0].y), max(uRadii[0].z, uRadii[0].w));
    float reach = rMax * (1.0 + SQUIRCLE);
    if ((inBox.x > rMax && inBox.y > rMax) || inBox.x > reach || inBox.y > reach) {
      body = interiorAt(0, p, tabLift);
      cover = 1.0;
    }
  }
#endif
#endif
  if (cover <= 0.0) {
    Field f = Field(1e6, vec2(0.0, -1.0), vec2(0.0), vec2(1.0), 0.0, 0.0, 0.0, 1.0, 0.0, vec4(0.0));
    // Beyond the hairline and the refracted footprint only the shadow remains.
    float reach = HAIRLINE_WIDTH + 2.0 * uPixel + spread + 0.0625;
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
    bool outsideBody = max(outBox.x, outBox.y) > reach;
#else
    vec2 gap = max(uBodyBounds.xy - p, p - uBodyBounds.zw);
    bool outsideBody = uBodyBounds.x <= uBodyBounds.z && max(gap.x, gap.y) > reach;
#endif
    if (outsideBody) {
      f.alpha = uShape[0].z;
    } else {
#if defined(GLASS_SINGLE) || defined(GLASS_PILLS) || defined(GLASS_BAR)
      f = shapeField(0, p);
#else
      f = groupField(0, uBodyEnd, p);
#endif
      // A refracted ray covers a wider footprint on the underlying bar. Fade
      // its silhouette across that footprint to avoid a hard RGB contour.
      float footprint = 0.8 * uPixel + spread;
      cover = (1.0 - smoothstep(-footprint, footprint, f.d)) * f.alpha;
      dark = hairline(p, f.n, f.d) * f.alpha * (uPixel / (uPixel + spread));
      dark *= 1.0 - 0.8 * tabLift;
    }
    if (uParams.z > 0.0 && cover < 1.0) {
      float shade = shadowAt(p);
      // The shadow fills the remaining area outside both the face and the hairline.
      dark += (1.0 - cover - dark) * uParams.z * shade * f.alpha;
    }
    if (cover > 0.0) body = bodyColor(p, f, tabLift);
  }
  if (cover > 0.0) {
    float selected = 0.0;
#if defined(GLASS_PILLS) || defined(GLASS_BAR) || defined(GLASS_EXTENDED)
    vec4 pill = pillsAt(p, selected);
    body = pill.rgb + body * (1.0 - pill.a);
#ifdef GLASS_COMPACT_BAR
    selected = max(selected, lensSelection);
    // Coast: the lens's tint, under the words.
    if (lensSelection > 0.0) body = mix(body, uShapeTint[1].rgb, uShapeTint[1].a * lensSelection);
#endif
#endif
    if (includeLabels && uLabeled > 0) {
#ifdef GLASS_COMPACT_BAR
      vec2 labelAt = lensLabelAt;
#else
      vec2 labelAt = p;
#endif
      body = labelOver(body, labelAt * uLabelMap.xy + uLabelMap.zw, selected);
    }
  }
  vec4 result = vec4(body * cover, cover + dark);
#ifdef GLASS_PROGRESSIVE
  if (uProgressiveParams.z > 0.0) {
    // Premultiplied RGB and alpha fade together, leaving the real DOM visible
    // at the zero-blur edge. The fade follows the selected direction.
    float across = progressivePosition(p - uBox[0].xy, uBox[0].zw, 0.0);
    float there = smoothstep(0.012, 0.10, across);
    // Coast: a sliver is so narrow that a tenth of it is a line. It comes up over half of itself, about as many px as the whole takes.
    if (uProgressiveSliver.x > 0.0)
      there = mix(smoothstep(0.0, 0.5, progressivePosition(p - uBox[0].xy, uBox[0].zw, uProgressiveSliver.x)), there, uProgressiveSliver.z);
    result *= there * progressiveFalloffAt(p - uBox[0].xy, uBox[0].zw);
  }
#endif
  return result;
}
#endif

#if defined(GLASS_SLIDER) || defined(GLASS_SWITCH)
vec4 composeThumb(vec2 p) {
#ifdef GLASS_SWITCH
  const bool toggle = true;
#else
  const bool toggle = false;
#endif
  Field f;
  f.d = 1e6;
  f.n = vec2(0.0, -1.0);
  f.c = vec2(0.0);
  f.h = vec2(1.0);
  f.r = 0.0;
  f.alpha = 0.0;
  f.lift = 0.0;
  f.magnify = 1.0;
  f.light = 0.0;
  f.tint = vec4(0.0);
  float cover = 0.0;
  float halfMin = 1.0;

  float lift = 0.0;
  float shade = 0.0;

  bool skipLoneResting = false;
  if (uShape[0].x <= 0.0) {
    vec2 outLens = abs(p - uBox[0].xy) - uBox[0].zw;
    skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
  }
  if (!skipLoneResting) {
    f = shapeField(0, p);
    // The hairline sits within the measured diameter.
    f.d += 0.5;
    cover = coverage(f.d) * f.alpha;
    halfMin = max(min(f.h.x, f.h.y), 1.0);
    lift = clamp(f.lift, 0.0, 1.0);
  }

  if (lift > 0.0 && cover < 1.0) {
    float sigma = mix(1.0, 3.0, lift);
    float drop = shapeDistanceOnly(0, p - vec2(0.0, 8.0));
    float width = 4.0;
    float ring = gaussianEdge((drop + width) / sigma) - gaussianEdge(drop / sigma);
    float strength = mix(0.15, 0.4, uOptics.x);
    shade = clamp(strength * lift * f.alpha * ring * (1.0 - cover), 0.0, 1.0);
    shade += thumbHairline(p, f.n, f.d) * f.alpha * (1.0 - shade);
  }

  vec4 result = vec4(0.0, 0.0, 0.0, shade);
  if (cover <= 0.0) return result;

  float within = max(-f.d, 0.0);
  float size = 2.0 * halfMin;
  vec3 seen = vec3(0.0);
  if (f.tint.a < 1.0) {
    vec2 shift = thumbRefraction(f.n, within, size, lift, toggle);
    vec2 image = f.c + (p - f.c) / max(f.magnify, 1e-3);
    vec2 at = image + shift;
    seen = sharpAt(at);
  }
  // A thumb's tint is its paint (a white knob at rest), so it covers rather than colors.
  if (f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  seen += (1.0 - seen) * f.light * (uOptics.x > 0.5 ? 0.18 : 0.3);
  seen = thumbFace(seen, f.n, within / halfMin, toggle);
  if (toggle && within < 1.2 + uPixel) {
    // Sample the local backdrop separately from the transmitted image. A
    // pixel-integrated bevel keeps the tint stable at fractional positions.
    float bevel = rimCoverage(-f.d, 1.2) / max(coverage(f.d), 1e-4);
    // Interpolate the light caught by the two shoulders along the flatter
    // edge. Follow the local color again as the rim turns around each end.
    float reach = max(0.28 * size * abs(f.n.y), uPixel);
    float x = p.x - f.c.x;
    float y = p.y - f.n.y * (0.135 * size);
    vec3 left = sharpAt(vec2(min(p.x, f.c.x - reach), y));
    vec3 right = sharpAt(vec2(max(p.x, f.c.x + reach), y));
    vec3 reflected = mix(left, right, smoothstep(-reach, reach, x));
    seen = mix(seen, reflected, bevel * abs(f.n.y) * lift);
  }
  seen = finishThumb(seen, f.n, f.d, toggle);
  return vec4(seen * cover, cover) + result * (1.0 - cover);
}
#endif

#if defined(GLASS_BAR) || defined(GLASS_EXTENDED)
// The label sits above the bar. Integrate overlapping wavelength bands along
// the refracted footprint, carrying each sample's coverage with its color.
vec3 lensLabels(vec3 body, vec2 at, vec2 spread) {
  vec2 uv = at * uLabelMap.xy + uLabelMap.zw;
  vec3 center = labelOver(body, uv, 1.0);
  if (dot(spread, spread) < 0.01 * uPixel * uPixel) return center;
  // Sample a finite aperture across the spectrum. Stagger the pairs so
  // strokes perpendicular to the dispersion soften at the rim too.
  vec2 stepUV = spread * uLabelMap.xy / 3.0;
  vec2 crossUV = vec2(-spread.y, spread.x) * uLabelMap.xy * 0.19;
  vec3 lo = labelOver(body, uv - stepUV - crossUV, 1.0);
  vec3 hi = labelOver(body, uv + stepUV + crossUV, 1.0);
  vec3 amber = labelOver(body, uv - 2.0 * stepUV + crossUV, 1.0);
  vec3 cyan = labelOver(body, uv + 2.0 * stepUV - crossUV, 1.0);
  vec3 red = labelOver(body, uv - 3.0 * stepUV, 1.0);
  vec3 blue = labelOver(body, uv + 3.0 * stepUV, 1.0);
  // Average light in approximate linear space. Each channel sums to one.
  vec3 energy = red * red * vec3(0.18, 0.0, 0.0) + amber * amber * vec3(0.36, 0.06, 0.0)
              + lo * lo * vec3(0.32, 0.25, 0.01) + center * center * vec3(0.13, 0.38, 0.09)
              + hi * hi * vec3(0.01, 0.25, 0.27) + cyan * cyan * vec3(0.0, 0.06, 0.39)
              + blue * blue * vec3(0.0, 0.0, 0.24);
  return sqrt(energy);
}

// Evaluates both the underlying ground and any lens above it using a single groundAt() call site
// so HLSL/FXC compiles one copy of groundAt instead of four, while skipping the unrefracted
// ground evaluation whenever a lens covers the pixel completely and skipping refracted ground
// taps whenever an opaque thumb tint covers them completely.
vec4 composeWithLens(vec2 p) {
#ifdef GLASS_BAR
  const bool hasLens = true;
  const bool thumb = false;
  const bool toggle = false;
#else
  bool hasLens = uLensEnd > uBodyEnd;
  bool thumb = uLensKind == 1 || uLensKind == 2;
  bool toggle = uLensKind == 2;
#endif
  bool tab = uLensKind == 3;
  Field f;
  f.d = 1e6;
  f.n = vec2(0.0, -1.0);
  f.c = vec2(0.0);
  f.h = vec2(1.0);
  f.r = 0.0;
  f.alpha = 0.0;
  f.lift = 0.0;
  f.magnify = 1.0;
  f.light = 0.0;
  f.tint = vec4(0.0);
  float cover = 0.0;
  float halfMin = 1.0;

  float lift = 0.0;
  float shade = 0.0;

  if (hasLens) {
    bool skipLoneResting = false;
#ifdef GLASS_BAR
    if (uShape[1].x <= 0.0) {
      vec2 outLens = abs(p - uBox[1].xy) - uBox[1].zw;
      skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
    }
#else
    if (uLensEnd - uBodyEnd == 1 && uShape[uBodyEnd].x <= 0.0) {
      vec2 outLens = abs(p - uBox[uBodyEnd].xy) - uBox[uBodyEnd].zw;
      skipLoneResting = max(outLens.x, outLens.y) > HAIRLINE_WIDTH + 2.0 * uPixel + 0.0625;
    }
#endif
    if (!skipLoneResting) {
#ifdef GLASS_BAR
      f = shapeField(1, p);
#else
      f = groupField(uBodyEnd, uLensEnd, p);
      // The hairline sits within the measured diameter.
      if (thumb) f.d += 0.5;
#endif
      cover = coverage(f.d) * f.alpha;
      halfMin = max(min(f.h.x, f.h.y), 1.0);
      lift = clamp(f.lift, 0.0, 1.0);
    }
  }

  // A lifted lens casts a soft ring of shadow just past its edge, and a hairline around it so
  // it floats clear of the bar on light and dark backdrops alike. At rest (no lift) or fully
  // covered, both weigh 0.
  if (hasLens && lift > 0.0 && cover < 1.0) {
    float sigma = mix(1.0, 3.0, lift);
    vec2 shadowPos = p - vec2(0.0, 8.0);
#ifdef GLASS_BAR
    float drop = shapeDistanceOnly(1, shadowPos);
#else
    float drop = groupDistance(uBodyEnd, uLensEnd, shadowPos);
#endif
    float width = 4.0;
    float ring = gaussianEdge((drop + width) / sigma) - gaussianEdge(drop / sigma);
    float strength = thumb ? mix(0.15, 0.4, uOptics.x) : 0.1;
    shade = clamp(strength * lift * f.alpha * ring * (1.0 - cover), 0.0, 1.0);
    // The dispersion pass adds its own outer lip after sampling this hairline.
    float line = thumb ? thumbHairline(p, f.n, f.d)
                       : min((tab ? 0.3 : 1.35) * lift * hairline(p, f.n, f.d), 0.6);
    shade += line * f.alpha * (1.0 - shade);
  }

  float within = 0.0;
  float size = 2.0 * halfMin;
  vec2 image = p;
  vec2 at = p;
  float split = 0.0;
  float barEdge = 0.0;
  vec2 labelSpread = vec2(0.0);
  vec2 splitAxis = f.n;
  int taps = 0;
  if (cover > 0.0) {
    within = max(-f.d, 0.0);
    if (f.tint.a < 1.0) {
      vec2 lensShift = vec2(0.0);
      float dispersion = 0.0;
      if (!thumb && !tab) {
        // The image rolls over at the curved ends, but the flat top and
        // bottom need a shallower bend to avoid reflecting the text twice.
        float turn = smoothstep(0.0, 0.65, abs(f.n.x));
        float band = mix(0.19, 0.27, turn);
        float shoulder = max(1.0 - within / (size * band), 0.0);
        float roll = shoulder * shoulder;
        // The outermost rays curve back toward the optical centre instead
        // of continuing in a straight line along the capsule normal.
        vec2 radial = (p - f.c) / max(length(p - f.c), 1.0);
        vec2 ray = mix(f.n, radial, 0.54 * roll);
        lensShift = -ray * size * mix(0.061, 0.134, turn) * roll;
        // Fan out along the arc as well as across it. A stroke running
        // straight into the edge still splits as it wraps around the lens.
        vec2 tangent = vec2(f.n.y, -f.n.x);
        vec2 axis = tangent * (1.0 - 2.0 * smoothstep(0.1, 0.68, abs(f.n.y))) + 0.55 * f.n;
        float spread = mix(0.022, 0.044, turn) * shoulder * (0.25 + 0.75 * shoulder);
        labelSpread = axis * (size * spread * lift);
        barEdge = 1.0 - smoothstep(0.0, 0.235 * size, within);
        splitAxis = mix(f.n, tangent + f.n * dot(f.n, uLight), lift);
        dispersion = size * barEdge * (0.004 + mix(0.022, 0.032, uOptics.x) * turn);
      }
      vec2 shift = thumb ? thumbRefraction(f.n, within, size, lift, toggle) : lensShift * lift;
      split = dispersion * lift;
      image = f.c + (p - f.c) / max(f.magnify, 1e-3);
      at = image + shift;
      taps = !tab && !thumb && abs(split) > 0.10 * uPixel ? 3 : 1;
    }
  }

  // At the shoulder the background passes around the lens while the nearer
  // label curls inward.
  vec2 groundPos = at;
  float groundSpread = 0.0;
  if (tab && taps > 0) {
    at = tabContent(p, f.n, within, size, lift, f.c, f.magnify);
    groundPos = tabRay(p, f.n, within, size, lift, groundSpread);
    groundSpread *= lift;
  } else if (!thumb && taps > 0) {
    float bend = barEdge * (0.055 - 0.061 * barEdge);
    groundPos = mix(at, mix(image, p, barEdge) + f.n * (bend * size), lift);
    groundSpread = barEdge * size * 0.039 * lift;
  }
  vec4 under = vec4(0.0);
  vec3 seen = vec3(0.0);
  int firstStep = cover < 1.0 ? -1 : 0;
  for (int ch = firstStep; ch < taps; ch += 1) {
    float fringe = taps == 3 ? float(ch - 1) * split : 0.0;
    vec2 base = ch < 0 ? p : groundPos + splitAxis * fringe;
    vec4 ground = groundAt(base, ch < 0 || thumb, ch < 0 ? 0.0 : groundSpread, tab && ch >= 0 ? lift : 0.0);
    if (ch < 0) {
      under = ground;
    } else {
      vec3 g = ground.rgb;
      if (ground.a < 1.0) g += lensBackdrop(base, f.n, tab ? lift : 0.0) * (1.0 - ground.a);
      if (taps == 1) seen = g;
      else if (!thumb) {
        // Overlap the three existing rays so a bright detail beyond the
        // bar cannot break up into isolated red, green and blue pixels.
        vec3 weight = ch == 0 ? vec3(0.64, 0.18, 0.04)
                    : ch == 1 ? vec3(0.32, 0.64, 0.32) : vec3(0.04, 0.18, 0.64);
        seen += g * weight;
      } else if (ch == 0) seen.r = g.r;
      else if (ch == 1) seen.g = g.g;
      else seen.b = g.b;
    }
  }

  vec4 result = vec4(under.rgb * (1.0 - shade), under.a + shade * (1.0 - under.a));
  if (cover <= 0.0) return result;

  // Coast: a lens tints what is behind it, under the words, so each word keeps its own color.
  if (!thumb && f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  if (!thumb && uLabeled > 0 && taps > 0) seen = lensLabels(seen, at, labelSpread);

  // A thumb's tint is its paint (a white knob at rest), so it covers rather than colors.
  if (thumb && f.tint.a > 0.0) seen = mix(seen, f.tint.rgb, f.tint.a);
  seen += (1.0 - seen) * f.light * (uOptics.x > 0.5 ? 0.18 : 0.3);
#ifndef GLASS_BAR
  if (thumb) seen = thumbFace(seen, f.n, within / halfMin, toggle);
  if (toggle && within < 1.2 + uPixel) {
    // Sample the local backdrop separately from the transmitted image. A
    // pixel-integrated bevel keeps the tint stable at fractional positions.
    float bevel = rimCoverage(-f.d, 1.2) / max(coverage(f.d), 1e-4);
    // Interpolate the light caught by the two shoulders along the flatter
    // edge. Follow the local color again as the rim turns around each end.
    float reach = max(0.28 * size * abs(f.n.y), uPixel);
    float x = p.x - f.c.x;
    float y = p.y - f.n.y * (0.135 * size);
    vec3 left = sharpAt(vec2(min(p.x, f.c.x - reach), y));
    vec3 right = sharpAt(vec2(max(p.x, f.c.x + reach), y));
    vec3 reflected = mix(left, right, smoothstep(-reach, reach, x));
    seen = mix(seen, reflected, bevel * abs(f.n.y) * lift);
  }
#endif
  if (tab) return vec4(seen * cover, cover) + result * (1.0 - cover);
#ifndef GLASS_BAR
  if (thumb) return vec4(finishThumb(seen, f.n, f.d, toggle) * cover, cover) + result * (1.0 - cover);
#endif
  seen = finish(seen, f.n, f.d);
  // Shade the curved shoulder, leaving the flat centre and its labels clear.
  float rim = rimCoverage(-f.d, uPixel * 0.9) / max(coverage(f.d), 1e-4);
  seen *= 1.0 - barEdge * lift * mix(0.05, 0.075, uOptics.x);
  float shown = smoothstep(0.0, 0.35, lift);
  float catchLight = 0.55 + 0.45 * abs(dot(f.n, uLight.xy));
  float glint = clamp(rim * catchLight * shown, 0.0, 1.0);
  seen += (1.0 - seen) * glint * (uOptics.x > 0.5 ? 0.22 : 0.45);
  float inner = rimCoverage(-f.d - uPixel, uPixel * 0.9) / max(coverage(f.d), 1e-4);
  seen *= 1.0 - inner * shown * (uOptics.x > 0.5 ? 0.23 : 0.15);
  return vec4(seen * cover, cover) + result * (1.0 - cover);
}
#endif

void main() {
  vec2 p = gl_FragCoord.xy * uFragToLocal.xy + uFragToLocal.zw;
#if defined(GLASS_SHADOW)
  // The strips are outside every body. Keep the unshifted local position
  // live as in groundAt: folding the shadow offset into uFragToLocal changes
  // rounding on Metal, enough to flip an alpha byte at fractional scales.
  bool outside = any(greaterThan(abs(p - uBox[0].xy), uBox[0].zw));
  float dark = outside && uParams.z > 0.0 ? uParams.z * shadowAt(p) : 0.0;
  if (uCast > 0.5) dark = castAt(p);
  vec4 color = vec4(0.0, 0.0, 0.0, dark);
#elif defined(GLASS_COMPACT_BAR)
  // Keep a single ground evaluation and label read, even at the tab bevel.
  vec2 sampleAt = p;
  lensLabelAt = p;
  float spread = 0.0;
  float tabLift = 0.0;
  float cover = 0.0;
  float shade = 0.0;
  vec2 n = vec2(0.0, -1.0);
  float d = 1e6;
  if (uLensEnd == 2) {
    vec2 h = uBox[1].zw;
    float radius = min(h.x, h.y);
    d = cornerDistance(shapeCorner(1, p), uOptics.y, n);
    cover = coverage(d) * uShape[1].z;
    lensSelection = cover;
    float lift = uShape[1].x;
    float band = max(1.0, uBox[1].w * 0.45);
    float shoulder = 1.0 - smoothstep(0.0, band, -d);
    vec2 center = uBox[1].xy;
    vec2 image = center + (p - center) / max(uShape[1].y, 1e-3);
    sampleAt = mix(p, image - n * (shoulder * lift * band * 0.24), cover);
    lensLabelAt = sampleAt;
    if (uLensKind == 3 && cover > 0.0) {
      float size = max(2.0 * radius, 1.0);
      float within = max(-d, 0.0);
      vec2 ray = tabRay(p, n, within, size, lift, spread);
      lensLabelAt = mix(p, tabContent(p, n, within, size, lift, center, uShape[1].y), cover);
      tabLift = lift * cover;
      sampleAt = mix(p, ray, cover);
      spread *= tabLift;
    }
    shade = (1.0 - cover) * lift * uShape[1].z * 0.14 * (1.0 - smoothstep(0.0, band, d));
  }
  vec4 color = groundAt(sampleAt, true, spread, tabLift);
  color = vec4(color.rgb * (1.0 - shade), color.a + (1.0 - color.a) * shade);
  if (cover > 0.0) {
    vec3 seen = color.rgb;
    if (color.a < 1.0)
      seen += mix(lensBackdrop(sampleAt, n, tabLift), uShapeTint[1].rgb, uShapeTint[1].a) * (1.0 - color.a);
    if (uLensKind != 3) {
      seen = finish(seen, n, d);
      seen += (1.0 - seen) * rimCoverage(-d, uPixel) * 0.36;
    }
    color = mix(color, vec4(seen, 1.0), cover);
  }
#elif defined(GLASS_SLIDER) || defined(GLASS_SWITCH)
  vec4 color = composeThumb(p);
#elif defined(GLASS_BAR) || defined(GLASS_EXTENDED)
  vec4 color = composeWithLens(p);
#else
  vec4 color = groundAt(p, true, 0.0, 0.0);
#endif
#if !defined(GLASS_SHADOW) && !defined(GLASS_SLIDER) && !defined(GLASS_SWITCH)
  // The shadow only fills what the face and the outline leave open, as if it lay behind them.
  // So it can be taken out of the whole again, also after a lens has refracted it.
  if (uCast > 0.5 && color.a < 1.0)
    color.a = max(0.0, 1.0 - (1.0 - color.a) / max(1.0 - castAt(p), 1e-3));
#endif
  outColor = color * uOpacity;
#ifdef GLASS_PROGRESSIVE
  // Coast: where a progressive blur is almost clear, eight bits round its opacity and its colour apart, and the page
  // under it comes out a step darker from one pixel to the next: a line where the blur begins. So both are rounded
  // here, together and with a grain, as the last thing before they are written, whatever else made it clearer.
  float much = outColor.a * 255.0;
  if (uProgressiveParams.z > 0.0 && much > 0.0 && much < 255.0) {
    float first = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 second = fract(first + vec3(0.2547, 0.5069, 0.7513));
    float kept = floor(much + first) / 255.0;
    outColor = vec4(floor(outColor.rgb / outColor.a * kept * 255.0 + second) / 255.0, kept);
  }
#endif
}
\`,Pe=\`float gaussianEdge(float x) {
  float a = abs(x) * 0.70710678;
  float t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  float e = 1.0 - 1.0 / (t * t * t * t);
  return 0.5 * (1.0 + sign(x) * e);
}

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 sharpAt(vec2 local) {
  return textureLod(uBackdrop, local * uLocalToBackdrop.xy + uLocalToBackdrop.zw, 0.0).rgb;
}

// The light comes from straight above (y is down); specular glass turns the same highlights to
// \\\`uLight\\\`, so they slide around the rim toward the pointer and stay exactly as subtle.
const vec2 LIGHT_AXIS = vec2(0.0, -1.0);
const float BEVEL = 1.2;
const float SHADE_DEPTH = 18.0;
const float SHEEN_DEPTH = 6.0;
const float SHADE = 0.019;
const float HAIRLINE_WIDTH = 0.85;

// The lighting on the face: a faint shade inside the lit edge and along the flanks, a sheen
// screen-blended just inside the top and bottom, and two thin specular rims on the bevel.
vec3 finish(vec3 seen, vec2 n, float d) {
  if (d > -SHADE_DEPTH) {
    float within = max(-d, 0.0);
    float facing = dot(n, uLight.xy);
    float alignment = abs(facing);
    // Only one of the opposing lights contributes at a time.
    float shine = alignment * alignment * alignment;
    float flank = 1.0 - alignment;
    float bump = smoothstep(0.0, 7.0, within) * (1.0 - smoothstep(7.0, SHADE_DEPTH, within));
    float flankBand = 1.0 - smoothstep(5.0, 17.0, within);
    seen *= 1.0 - (SHADE * max(facing, 0.0) * bump + SHADE * flank * flankBand);
    // The caller multiplies by face coverage. Keep the highlight's weight relative to
    // the covered part of the pixel. 0.85 gives the same area as the old cos^3 bevel.
    float bevel = rimCoverage(-d, 0.85 * BEVEL) / max(coverage(d), 1e-4);
    float gleam = uLighting.x * shine * bevel;
    float carried = 1.0 - clamp(within / SHEEN_DEPTH, 0.0, 1.0);
    float sheen = uLighting.y * shine * carried;
    seen += (1.0 - seen) * sheen;
    seen = min(seen + gleam, vec3(1.0));
  }
  return seen;
}

// Darken only the part of the pixel occupied by the outer hairline. Bound the opacity
// before weighting it, so shades near black cannot turn a sliver into a solid dot.
float hairline(vec2 p, vec2 n, float d) {
  float band = rimCoverage(d, HAIRLINE_WIDTH);
  float dark = 0.0;
  if (band > 0.0) {
    float flank = 1.0 - abs(dot(n, LIGHT_AXIS));
    float strength = uLighting.z * mix(uLighting.w, 1.0, flank);
    float luma = dot(sharpAt(p), LUMA);
    dark = band * min(strength / max(luma, 0.35), 0.9);
  }
  return dark;
}

float thumbHairline(vec2 p, vec2 n, float d) {
  return min((1.45 + 0.6 * abs(n.y)) * hairline(p, n, d), 0.95);
}

#if defined(GLASS_SLIDER) || defined(GLASS_SWITCH) || defined(GLASS_EXTENDED) || defined(GLASS_TAB_DISPERSION)
// On a thumb the whole face catches light. Keep saturated fills vivid through
// the glass, with a soft band of shade under the lit shoulder and at the ends.
vec3 thumbFace(vec3 seen, vec2 n, float depth, bool toggle) {
  float facing = dot(n, uLight);
  float flank = 1.0 - abs(facing);
  float shoulder = smoothstep(0.0, 0.5, depth) * (1.0 - smoothstep(0.5, 0.94, depth));
  float shade = max(facing, 0.0) * shoulder;
  float ends = flank * (1.0 - smoothstep(0.16, 0.56, depth));
  vec3 chroma = seen - dot(seen, LUMA);
  seen = mix(seen, vec3(1.0), 0.1) + 0.1 * chroma;
  float shoulderShade = toggle ? 0.16 : 0.05;
  if (toggle) {
    // Let dark backdrops keep their reflected light between the rail and rim.
    shade *= smoothstep(0.08, 0.26, dot(seen, LUMA));
    ends *= 1.35;
  }
  seen = min(seen, vec3(1.0)) * (1.0 - shoulderShade * shade - mix(0.07, 0.145, uOptics.x) * ends);
  return max(seen - 0.032 * shade, vec3(0.0));
}

vec3 finishThumb(vec3 seen, vec2 n, float d, bool toggle) {
  seen = finish(seen, n, d);
  float rim = rimCoverage(-d, uPixel * 0.9) / max(coverage(d), 1e-4);
  return seen * (1.0 - rim * mix(0.16, (toggle ? 0.4 : 0.07) * (1.0 - abs(n.y)), uOptics.x));
}

#endif
\`,Fe=\`#version 300 es
precision highp float;

// The input is the premultiplied bar seen through a lifted tab or segment.
// Only the transmitted image disperses. Reflections sit on the glass surface.
uniform sampler2D uBar;
uniform sampler2D uBackdrop;
uniform vec4 uFragToLocal;
uniform vec4 uLocalToBackdrop;
uniform vec2 uOrigin;
uniform vec4 uBox; // centre, half extents in local points
uniform vec4 uRadii;
uniform vec4 uSplits;
uniform float uSmoothing;
uniform vec2 uLight;
uniform vec4 uLighting;
uniform vec4 uOptics;
uniform bool uSegment;
uniform float uLift;
uniform float uOpacity;
uniform float uPixel;
// The shadow the bar casts, and its body, when that has a canvas of its own: alpha (0: it hasn't)
uniform float uCast;
uniform vec4 uShadow;
uniform vec4 uCastBox;
uniform vec4 uCastRadii;
uniform vec4 uCastSplits;
uniform float uCastSmoothing;
out vec4 outColor;

#include "corners.glsl"
#include "lighting.glsl"

vec3 readLayer(vec2 uv, vec2 background) {
  vec4 glass = textureLod(uBar, uv, 0.0);
  // A ray leaving the bar lands on the page, including any text outside it.
  if (glass.a < 1.0) glass.rgb += (1.0 - glass.a) * textureLod(uBackdrop, background, 0.0).rgb;
  return glass.rgb;
}

void main() {
  vec2 texel = gl_FragCoord.xy - uOrigin;
  vec4 base = texelFetch(uBar, ivec2(texel), 0);
  vec2 p = gl_FragCoord.xy * uFragToLocal.xy + uFragToLocal.zw;
  // Follow the same continuous shoulders as the refracted selection, even mid-stretch.
  float radius = min(uBox.z, uBox.w);
  Corner lens = cornerOf(p, uBox, uRadii, uSplits, uSmoothing);
  vec2 n = vec2(0.0);
  float depth = -lens.edge;
  // Most of the bar is outside the lens even before rounding its corners.
  if (depth > -HAIRLINE_WIDTH - uPixel) depth = -cornerDistance(lens, 0.0, n);
  const float spectralDepth = 0.4;
  float band = 14.0;
  if (depth > 0.0 && depth < band) {
    // Rotate the sampling axis 15 degrees before exchanging x and y.
    // Across the top the red image trails to the right, along the left
    // side it trails down. The order reverses at the opposite edge.
    vec2 axis = mat2(-0.258819, 0.965926, 0.965926, 0.258819) * n;
    // At full lift the outer samples reach 1/19 of the lens diameter.
    vec2 stepLocal = axis * (2.0 * radius * uLift / (19.0 * 3.0));
    vec2 invSize = 1.0 / vec2(textureSize(uBar, 0));
    vec2 uv = texel * invSize;
    vec2 stepUV = stepLocal * invSize / uFragToLocal.xy;
    vec2 bg = p * uLocalToBackdrop.xy + uLocalToBackdrop.zw;
    vec2 stepBG = stepLocal * uLocalToBackdrop.xy;

    // Seven equally spaced images with triangular spectral responses.
    // Reuse the centre read. Both sides contribute to green.
    vec3 sum = vec3(0.0, base.g * 3.0, 0.0);
    for (int i = 1; i <= 3; ++i) {
      float k = float(i);
      vec3 warm = readLayer(uv + k * stepUV, bg + k * stepBG);
      vec3 cool = readLayer(uv - k * stepUV, bg - k * stepBG);
      sum += vec3(k * warm.r, (3.0 - k) * (warm.g + cool.g), k * cool.b);
    }
    // UiUi's control foreground fades across a fixed 14-point edge band.
    float falloff = depth / band;
    float weight = (1.0 - falloff) * smoothstep(0.0, uPixel, depth);
    base.rgb = mix(base.rgb, base.a * sum / vec3(6.0, 9.0, 6.0), weight * uLift);
  }
  // Tabs keep the transmitted colours. Only the segment takes the thumb's face tint.
  vec2 fade = uSegment ? vec2(0.24, 0.65) : vec2(0.16, spectralDepth);
  if (depth > -HAIRLINE_WIDTH - uPixel && depth < radius * fade.y) {
    float face = coverage(-depth);
    float t = max(depth, 0.0) / max(radius, 1.0);
    if (face > 0.0) {
      vec3 seen = base.rgb / max(base.a, 1e-4);
      vec3 lit = uSegment ? thumbFace(seen, n, t, false) : seen;
      lit = finishThumb(lit, n, -depth, false);
      float weight = face * uLift * (1.0 - smoothstep(fade.x, fade.y, t));
      base.rgb = mix(base.rgb, base.a * lit, weight);
    }
    float edge = thumbHairline(p, n, -depth) * (1.0 - face) * uLift;
    base = mix(base, vec4(0.0, 0.0, 0.0, 1.0), edge);
  }
  // As in glass.frag: rays through the lens saw the shadow, but it is drawn on another canvas.
  if (uCast > 0.0 && base.a < 1.0) {
    vec2 unused;
    Corner body = cornerOf(p - uShadow.xy, uCastBox, uCastRadii, uCastSplits, uCastSmoothing);
    float d = cornerDistance(body, 0.0, unused) - uShadow.w;
    float shade = uShadow.z > 0.0 ? 1.0 - gaussianEdge(d / uShadow.z) : coverage(d);
    base.a = max(0.0, 1.0 - (1.0 - base.a) / max(1.0 - uCast * shade, 1e-3));
  }
  outColor = base * uOpacity;
}
\`;let Ie=W.map((e,t)=>\`uProgressive\${t}\`),Le=W.map((e,t)=>\`uLocalToProgressive\${t}\`),Re=[0,0,0,0],ze=[0,0,1],Be=[\`uFragToLocal\`,\`uLocalToBackdrop\`,\`uLocalToFrost\`,\`uLocalToLowFrost\`,\`uPixel\`,\`uBackdrop\`,\`uFrost\`,\`uFrosted\`,\`uLowFrost\`,\`uLowFrosted\`,\`uReflectionFrost\`,\`uReflectionFrosted\`,\`uLocalToReflectionFrost\`,\`uInvReflectionGamma\`,\`uInvFrostGamma\`,\`uProgressiveParams\`,\`uProgressiveCurve\`,\`uProgressiveSliver\`,\`uProgressiveFalloff\`,...Ie,...Le,\`uLabels\`,\`uLabeled\`,\`uLabelMap\`,\`uSelectionColor\`,\`uInks\`,\`uInk\`,\`uBodyEnd\`,\`uInterior\`,\`uBodyBounds\`,\`uLensEnd\`,\`uLensKind\`,\`uLensExpansion\`,\`uLensGive\`,\`uPillEnd\`,\`uBox\`,\`uRadii\`,\`uSplits\`,\`uShape\`,\`uShapeTint\`,\`uShapeLight\`,\`uSmoothing\`,\`uOptics\`,\`uRimProfile\`,\`uFrostSurface\`,\`uTextureScale\`,\`uParams\`,\`uFace\`,\`uLighting\`,\`uReflectionTop\`,\`uReflectionBottom\`,\`uReflectionLeft\`,\`uReflectionRight\`,\`uReflectionMaxDepth\`,\`uSharp\`,\`uLight\`,\`uTint\`,\`uTintFlat\`,\`uShadow\`,\`uCast\`,\`uCastBox\`,\`uCastRadii\`,\`uCastSplits\`,\`uCastSmoothing\`,\`uOpacity\`,\`uBar\`,\`uOrigin\`,\`uSegment\`,\`uLift\`],Ve=[0];function He(e){let t=e.shapes.length===1?e.shapes[0]:void 0;if(t&&t.role===\`body\`&&Ue(t))return{shapes:e.shapes,bodyEnd:1,lensEnd:1,merge:Ve};let n=[],r=0,i=0;for(let t of e.shapes)t.role===\`body\`&&Ue(t)&&(r+=1,n.length<12&&n.push(t));for(let t of e.shapes)t.role!==\`lens\`&&t.role!==\`thumb\`&&t.role!==\`slider\`||!Ue(t)||(i+=1,n.length<12&&n.push(t));for(let t of e.shapes)t.role===\`pill\`&&Ue(t)&&n.length<12&&n.push(t);let a=Math.min(r,12),o=Math.min(r+i,12);return{shapes:n,bodyEnd:a,lensEnd:o,merge:n.map((e,t)=>{let r=t<a?0:t<o?a:o,i=0;for(let a=r;a<t;a+=1){let t=n[a];t&&(i=Math.max(i,We(t,e)))}return i})}}function Ue(e){return e.alpha>0&&e.rect.width>0&&e.rect.height>0}function We(e,t){let n=Math.min(e.merge,t.merge,96);if(n<=0)return 0;let r=7.33*n/24,i=Math.abs(e.rect.x+e.rect.width/2-(t.rect.x+t.rect.width/2))-(e.rect.width+t.rect.width)/2,a=Math.abs(e.rect.y+e.rect.height/2-(t.rect.y+t.rect.height/2))-(e.rect.height+t.rect.height)/2,o=Math.max(i,a);if(e.taperMerge&&t.taperMerge&&o>0){let e=r*.8;if(o<e)return 2*o+n*(1-o/e)**2;let t=Math.max(0,(r-o)/(r-e));return 2*e*t*t*(3-2*t)}let s=Math.min(1,Math.max(0,(r-o)/r));return n*s*s*(3-2*s)}function Ge(t){let n=A;for(let r of t.shapes){let t=r.rect,i=e(r);n=M(n,ee(t.x-i,t.y-i,t.width+2*i,t.height+2*i))}let r=Ke(t);return r>0?I(n,r):n}function Ke(e){let t=0;for(let n=1;n<e.bodyEnd;n+=1){let r=e.merge[n]??0;r>t&&(t+=(r-t)**2/(4*r))}return t}function qe(e){let t=[];for(let n of e)n===\`thumb\`?t.push(3,2):n===\`lens\`&&t.push(4,1,8);return t.push(5,1,6,9),[...new Set(t)]}let Je=[10,5,1,4,3,2,8],Ye=[0,10],Xe=[{name:\`glass single\`,macro:\`GLASS_SINGLE\`},{name:\`glass pills\`,macro:\`GLASS_PILLS\`},{name:\`glass slider\`,macro:\`GLASS_SLIDER\`},{name:\`glass switch\`,macro:\`GLASS_SWITCH\`},{name:\`glass bar\`,macro:\`GLASS_BAR\`},{name:\`glass multi\`,macro:\`GLASS_MULTI\`},{name:\`glass extended\`,macro:\`GLASS_EXTENDED\`},{name:\`glass compact bar\`,macro:\`GLASS_COMPACT_BAR\`},{name:\`tab dispersion\`,macro:\`GLASS_TAB_DISPERSION\`,source:Fe},{name:\`glass shadow\`,macro:\`GLASS_SHADOW\`},{name:\`glass progressive blur\`,macro:\`GLASS_PROGRESSIVE\`}],Ze=Xe.map(({macro:e,source:t=Ne})=>t.replace(/^(#version 300 es\\r?\\n)/,\`$1#define \${e}\\n#define REFLECTION_REACH \${60 .toFixed(1)}\\n\`).replace(\`#include "corners.glsl"\`,Me).replace(\`#include "lighting.glsl"\`,Pe));function Qe(e){let t=e.shapes.length,n=e.bodyEnd,r=e.lensEnd-n,i=t-e.lensEnd;if(r===0&&i===0)return n===1?0:5;if(n===1&&r===0&&i>0)return 1;if(n===0&&r===1&&i===0){let t=e.shapes[0]?.role;if(t===\`slider\`)return 2;if(t===\`thumb\`)return 3}return n===1&&r===1&&e.shapes[1]?.role===\`lens\`?4:6}function $e(e){return e.blurGamma??(e.appearance===\`dark\`?.8:1.4)}let et=5e5;function tt(e){let{set:t}=e,[n,r,i,a]=e.scissor,o=(i-n)*(a-r);if(o<et||!t.bodyEnd||t.lensEnd!==t.bodyEnd||!e.surface.material.shadow?.blur||e.cast)return null;let s=A,c=2+2*e.pixel;for(let e=0;e<t.bodyEnd;e+=1){let n=t.shapes[e];if(n.alpha<1)return null;let r=n.rect;s=M(s,ee(r.x,r.y,r.width,r.height)),c+=(t.merge[e]??0)/4}let[l,u,d,f]=e.fragToLocal;if(!(l>0)||!u)return null;let[p,m,h,g]=I(s,c),_=Math.max(n,Math.floor((p-d)/l)),v=Math.max(r,Math.floor(((u<0?g:m)-f)/u)),y=Math.min(i,Math.ceil((h-d)/l)),b=Math.min(a,Math.ceil(((u<0?m:g)-f)/u));return _>=y||v>=b||o-(y-_)*(b-v)<et?null:[_,v,y,b]}function nt(){return{box:(/* @__PURE__ */ new Float32Array(48)).fill(NaN),radii:(/* @__PURE__ */ new Float32Array(48)).fill(NaN),splits:(/* @__PURE__ */ new Float32Array(48)).fill(NaN),shape:(/* @__PURE__ */ new Float32Array(48)).fill(NaN),tint:(/* @__PURE__ */ new Float32Array(48)).fill(NaN),light:(/* @__PURE__ */ new Float32Array(12)).fill(NaN),smoothing:(/* @__PURE__ */ new Float32Array(12)).fill(NaN),bodyEnd:NaN}}function rt(e,t,n){for(let r=0;r<n;r+=1)if(!Object.is(e[r],t[r])){for(;r<n;r+=1)e[r]=t[r];return!0}return!1}var it=class{gl;programs=Array(11).fill(null);pending=Array(11).fill(null);failed=Array.from({length:11},()=>null);rehearsed=/* @__PURE__ */ new Set;rehearsing=null;box=/* @__PURE__ */ new Float32Array(48);radii=/* @__PURE__ */ new Float32Array(48);splits=/* @__PURE__ */ new Float32Array(48);shape=/* @__PURE__ */ new Float32Array(48);tint=/* @__PURE__ */ new Float32Array(48);light=/* @__PURE__ */ new Float32Array(12);smoothing=/* @__PURE__ */ new Float32Array(12);empty;bar=null;parallel;completion;static begin(e){return at(e,0)}constructor(e,t){this.gl=e,this.completion=m(e),this.parallel=this.completion!==null,this.programs[0]=this.finish(t??at(e,0)),this.empty=e.createTexture(),c(e).texture(0,this.empty),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,/* @__PURE__ */ new Uint8Array(4))}finish(e){let t=this.gl,n=p(t,e),r=v(t,n,Be);return c(t).use(n),t.uniform1i(r.uBackdrop,0),t.uniform1i(r.uFrost,1),t.uniform1i(r.uLowFrost,4),t.uniform1i(r.uReflectionFrost,5),Ie.forEach((e,n)=>t.uniform1i(r[e],6+n)),t.uniform1i(r.uLabels,2),r.uBar&&t.uniform1i(r.uBar,3),{program:n,u:r,held:nt()}}prepare(e,t=!1,n=!1){t&&this.begin(9),this.begin(this.variant(e,n)),e.shapes[e.bodyEnd]?.selectionLens&&this.begin(8)}warmNext(e){if(this.gl.isContextLost())return!1;for(let t of e){let e=this.resolve(t);if(!(this.programs[e]||this.pending[e]||this.failed[e]))return this.begin(e),this.parallel||this.settle(),!0}return!1}settle(){let e=!1;for(let t=0;t<11;t+=1){let n=this.pending[t];if(n){if(!h(this.gl,n,this.completion))e=!0;else{this.pending[t]=null;try{this.programs[t]=this.finish(n)}catch(e){this.failed[t]=[e]}}}}return e}rehearse(e){let t=this.gl;if(t.isContextLost())return!1;let n=this.programs.flatMap((t,n)=>t&&(!e||e.includes(n))?[n*2,n*2+1]:[]).find(e=>!this.rehearsed.has(e));if(n===void 0)return!1;this.rehearsed.add(n);let r=c(t),i=y(t,1,1);for(let e=0;e<6+Ie.length;e+=1)r.texture(e,this.empty);return r.use(this.programs[n>>1].program),r.viewport(0,0,1,1),r.scissor(0,0,1,1),r.framebuffer(n%2?null:i.framebuffer),r.blend(n%2==0),t.drawArrays(t.TRIANGLES,0,3),r.clear(0,0,0,0),b(t,i),this.mark(),!0}mark(){let{gl:e}=this;this.rehearsing&&e.deleteSync(this.rehearsing),this.rehearsing=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush()}get busy(){let{gl:e,rehearsing:t}=this;return!t||e.isContextLost()?!1:e.getSyncParameter(t,e.SYNC_STATUS)!==e.SIGNALED||(e.deleteSync(t),this.rehearsing=null,!1)}isLinked(e){return this.programs[this.resolve(e)]!==null}begin(e){!this.programs[e]&&!this.pending[e]&&(this.pending[e]=at(this.gl,e))}resolve(e){return!this.parallel&&(e===1||e===4)?7:e}variant(e,t=!1){let n=Qe(e);return this.resolve(t&&n===0?10:n)}programFor(e){let t=this.programs[e];if(t)return t;let n=this.failed[e];if(n)throw n[0];let r=this.programs[6],i=this.pending[e];return e!==8&&e!==9&&e!==10&&r&&this.parallel&&(!i||!h(this.gl,i,this.completion))?(this.begin(e),r):(this.pending[e]=null,t=this.finish(i??at(this.gl,e)),this.programs[e]=t,t)}draw(e){if(!e.set.shapes.length)return;let[t,n,r,i]=e.scissor;if(r<=t||i<=n)return;let a=e.set.lensEnd===e.set.bodyEnd+1?e.set.shapes[e.set.bodyEnd]:null;if(a?.selectionLens&&a.lift>0&&a.alpha>0)this.drawTab(e,a);else{let t=this.programs[9],n=t&&tt(e);t&&n?(this.drawGlass({...e,scissor:n}),this.drawGlass(e,t,n)):this.drawGlass(e)}}drawCast(e){let[t,n,r,i]=e.scissor;r<=t||i<=n||this.drawGlass({...e,cast:!0},this.programFor(9))}drawTab(e,t){let n=this.gl,[r,i,a,o]=e.scissor,[s,l,u,d]=e.fragToLocal,f=t.rect,p=Math.min(t.lift,1),m=f.x+f.width/2,h=f.y+f.height/2,g=(m-u)/s,_=(h-d)/l,v=f.width/(2*Math.abs(s)),x=f.height/(2*Math.abs(l)),S=Math.min(f.width,f.height)*p/19,C=Math.ceil(S/Math.abs(s))+1,w=Math.ceil(S/Math.abs(l))+1;if(g+v+C<=r||g-v-C>=a||_+x+w<=i||_-x-w>=o)return this.drawGlass(e);let T=Math.min(r,Math.max(r-C,Math.floor(g-v)-C)),E=Math.min(i,Math.max(i-w,Math.floor(_-x)-w)),D=Math.max(a,Math.min(a+C,Math.ceil(g+v)+C))-T,O=Math.max(o,Math.min(o+w,Math.ceil(_+x)+w))-E;if(!this.bar||this.bar.width<D||this.bar.height<O){let e=Math.max(this.bar?.width??0,Math.ceil(D/64)*64),t=Math.max(this.bar?.height??0,Math.ceil(O/64)*64);b(n,this.bar),this.bar=y(n,e,t)}this.drawGlass({...e,framebuffer:this.bar.framebuffer,targetWidth:this.bar.width,targetHeight:this.bar.height,scissor:[0,0,D,O],fragToLocal:[s,l,u+T*s,d+E*l],blend:!1,opacity:1,cast:!1});let k=this.programFor(8);this.bind(e,k);let A=c(n);A.texture(3,this.bar.texture),A.uniform2f(k.u.uOrigin,T,E);let j=e.set.bodyEnd;n.uniform4fv(k.u.uBox,this.box,j*4,4),n.uniform4fv(k.u.uRadii,this.radii,j*4,4),n.uniform4fv(k.u.uSplits,this.splits,j*4,4),n.uniform1fv(k.u.uSmoothing,this.smoothing,j,1),this.setLighting(k.u,e.surface.material),A.uniform1i(k.u.uSegment,+(t.selectionLens===\`segment\`)),A.uniform1f(k.u.uLift,p);let M=e.cast&&j>0?e.surface.material.shadow:null;A.uniform1f(k.u.uCast,M?M.color[3]*this.shape[2]:0),M&&(this.setShadow(k.u,M),n.uniform4fv(k.u.uCastBox,this.box,0,4),n.uniform4fv(k.u.uCastRadii,this.radii,0,4),n.uniform4fv(k.u.uCastSplits,this.splits,0,4),A.uniform1f(k.u.uCastSmoothing,this.smoothing[0])),A.uniform1f(k.u.uOpacity,Math.min(1,Math.max(0,e.opacity))),n.drawArrays(n.TRIANGLES,0,3)}setShadow(e,t){c(this.gl).uniform4f(e.uShadow,t?.x??0,t?.y??0,(t?.blur??0)/2,t?.spread??0)}setLighting(e,t){let n=c(this.gl);if(n.uniform4f(e.uOptics,+(t.appearance===\`dark\`),Math.max(0,t.bezel),Math.max(0,t.pull),t.falloff===0?0:Math.max(.5,t.falloff)),n.uniform1f(e.uRimProfile,t.rimProfile??0),n.uniform4f(e.uFrostSurface,t.frostSpread??-1,t.frostTexture??0,+!!t.textureFollowsFrost,t.textureStyle??0),n.uniform1f(e.uTextureScale,t.textureScale??1),e.uReflectionMaxDepth){let r=t.reflectionEdges?.top??a,i=t.reflectionEdges?.bottom??a,o=t.reflectionEdges?.left??a,s=t.reflectionEdges?.right??a;n.uniform4f(e.uReflectionTop,...r),n.uniform4f(e.uReflectionBottom,...i),n.uniform4f(e.uReflectionLeft,...o),n.uniform4f(e.uReflectionRight,...s),n.uniform1f(e.uReflectionMaxDepth,[r,i,o,s].some(e=>e[0]>0||e[1]>0)?Math.max(12*r[3],12*i[3],12*o[3],12*s[3],1.2*Math.max(r[2],i[2],o[2],s[2])):0)}let r=t.lightAngle??null;n.uniform2f(e.uLight,r===null?0:Math.cos(r),r===null?-1:Math.sin(r)),n.uniform4f(e.uLighting,t.shine,t.sheen,t.hairline,t.hairlineCap)}bind(e,t){let{surface:n}=e,{program:r,u:i}=t,[a,o,s,l]=e.scissor,u=c(this.gl);u.framebuffer(e.framebuffer),u.viewport(0,0,e.targetWidth,e.targetHeight),(e.cast||t!==this.programs[9])&&u.scissor(a,o,s-a,l-o),u.blend(e.blend),u.use(r);let d=(n.size.width>0?n.screen.width/n.size.width:1)||1,f=(n.size.height>0?n.screen.height/n.size.height:1)||1,p=n.screen.x,m=n.screen.y;u.uniform4f(i.uFragToLocal,e.fragToLocal[0],e.fragToLocal[1],e.fragToLocal[2],e.fragToLocal[3]);let h=e.viewport.width,g=e.viewport.height;if(i.uLocalToBackdrop&&u.uniform4f(i.uLocalToBackdrop,d/h,f/g,p/h,m/g),e.frost&&i.uLocalToFrost){let[t,n]=e.frost.uvScale;u.uniform4f(i.uLocalToFrost,d*t,f*n,p*t,m*n)}if(e.lowFrost&&i.uLocalToLowFrost){let[t,n]=e.lowFrost.uvScale;u.uniform4f(i.uLocalToLowFrost,d*t,f*n,p*t,m*n)}if(e.reflectionFrost&&i.uLocalToReflectionFrost){let[t,n]=e.reflectionFrost.uvScale;u.uniform4f(i.uLocalToReflectionFrost,d*t,f*n,p*t,m*n)}if(i.uProgressiveParams){let t=e.progressive?.length?n.material.progressiveBlur??0:0,r=(n.material.progressiveAngle??90)*Math.PI/180;u.uniform4f(i.uProgressiveParams,Math.cos(r),Math.sin(r),t,1/(e.progressive?.[0]?.gamma??1)),i.uProgressiveCurve&&u.uniform2f(i.uProgressiveCurve,n.material.progressiveCurve??0,n.material.progressiveOver??0),i.uProgressiveSliver&&u.uniform3f(i.uProgressiveSliver,...n.material.progressiveSliver??ze),i.uProgressiveFalloff&&u.uniform4f(i.uProgressiveFalloff,...n.material.progressiveFalloff??Re),t>0?Le.forEach((t,n)=>{let r=e.progressive?.[n];if(u.texture(6+n,r?.texture??this.empty),r){let[e,n]=r.uvScale,[a,o]=r.uvOffset??[0,0];u.uniform4f(i[t],d*e,f*n,p*e+a,m*n+o)}}):Ie.forEach((e,t)=>u.texture(6+t,this.empty))}u.uniform1f(i.uPixel,e.pixel),u.texture(0,e.backdrop)}setBodyBounds(e,t){let n=1/0,r=1/0,i=-1/0,a=-1/0,o=0,s=!0,c=0,l=0,u=0,d=0;for(let e=0;e<t;e+=1){let t=4*e,f=Math.min(this.box[t+2]+Math.max(Math.abs(this.splits[t+2]),Math.abs(this.splits[t+3])),this.box[t+3]+Math.max(Math.abs(this.splits[t]),Math.abs(this.splits[t+1]))),p=this.shape[t+3];n=Math.min(n,this.box[t]-this.box[t+2]),r=Math.min(r,this.box[t+1]-this.box[t+3]),i=Math.max(i,this.box[t]+this.box[t+2]),a=Math.max(a,this.box[t+1]+this.box[t+3]),s&&=this.shape[t+2]===1,o+=p/4,f>l?(c=e,l=f,d=u+p):d=Math.max(d,f+p),u=Math.max(u,f)+p/4}let f=c*4,p=Math.max(this.radii[f],this.radii[f+1],this.radii[f+2],this.radii[f+3]);this.gl.uniform2f(e.uInterior,c,Math.max(d,p)),s?this.gl.uniform4f(e.uBodyBounds,n-o,r-o,i+o,a+o):this.gl.uniform4f(e.uBodyBounds,0,0,-1,-1)}drawGlass(e,t=this.programFor(this.variant(e.set,!!e.progressive?.length)),n){let r=this.gl,{surface:i,set:a}=e,o=i.material;this.bind(e,t);let{u:s,held:l}=t,u=c(r),d=e.frost?.texture??this.empty;if(u.texture(1,d),u.uniform1i(s.uFrosted,+!!e.frost),e.frost&&u.uniform1f(s.uInvFrostGamma,1/e.frost.gamma),s.uLowFrosted&&(u.texture(4,e.lowFrost?.texture??this.empty),u.uniform1i(s.uLowFrosted,+!!e.lowFrost)),s.uReflectionFrosted){let t=e.reflectionFrost;u.texture(5,t?.texture??this.empty),u.uniform1i(s.uReflectionFrosted,+!!t),t&&u.uniform1f(s.uInvReflectionGamma,1/t.gamma)}let f=e.labels?.texture??this.empty;u.texture(2,f);let p=a.shapes[0],m=e.labels&&p?.selectionColor,h=m?2:e.labels?1:p?.selectionColor?-1:0;m&&u.uniform4f(s.uSelectionColor,m[0],m[1],m[2],m[3]),u.uniform1i(s.uLabeled,h);let g=e.labels?.map,_=(m||p?.stretchLabels)&&p?.rect,v=g?g[0]*(_?i.size.width/_.width:1):0,y=g?g[1]*(_?i.size.height/_.height:1):0,b=g?g[2]-(_?_.x*v:0):0,x=g?g[3]-(_?_.y*y:0):0;u.uniform4f(s.uLabelMap,v,y,b,x);let S=m&&g?p?.selectionInks:void 0;if(u.uniform1i(s.uInks,S?Math.min(S.length,8):0),S&&g){let e=/* @__PURE__ */ new Float32Array(32);S.slice(0,8).forEach(({to:t,color:n},r)=>e.set([n[0],n[1],n[2],t*g[0]+g[2]],4*r)),r.uniform4fv(s.uInk,e)}let C=a.shapes.length,w=this.box,T=this.radii,E=this.splits,D=this.shape,O=this.tint,k=n?0:C;for(let e=0;e<k;e+=1){let t=a.shapes[e],n=t.rect,r=e*4,i=n.width/2,o=n.height/2;w[r]=n.x+i,w[r+1]=n.y+o,w[r+2]=i,w[r+3]=o;let s=t.radii,c=s[0],l=s[1],u=s[2],d=s[3];T[r]=c,T[r+1]=l,T[r+2]=u,T[r+3]=d;let f=c>=.001&&c===l&&c===u&&c===d;E[r]=f?0:o*(2*c/Math.max(c+d,.001)-1),E[r+1]=f?0:o*(2*l/Math.max(l+u,.001)-1),E[r+2]=f?0:i*(2*c/Math.max(c+l,.001)-1),E[r+3]=f?0:i*(2*d/Math.max(d+u,.001)-1),D[r]=Math.min(1,Math.max(0,t.lift)),D[r+1]=t.magnify>0?t.magnify:1,D[r+2]=Math.min(1,t.alpha),D[r+3]=a.merge[e]??0;let p=t.tint;O[r]=p?p[0]:0,O[r+1]=p?p[1]:0,O[r+2]=p?p[2]:0,O[r+3]=p?p[3]:0,this.light[e]=Math.min(1,Math.max(0,t.light)),this.smoothing[e]=Math.min(1,Math.max(0,t.smoothing??1))}let A=l.bodyEnd!==a.bodyEnd;if(A&&(u.uniform1i(s.uBodyEnd,a.bodyEnd),l.bodyEnd=a.bodyEnd),u.uniform1i(s.uLensEnd,a.lensEnd),a.lensEnd>a.bodyEnd){let e=a.lensEnd===a.bodyEnd+1?a.shapes[a.bodyEnd]:null,t=e?.role===\`slider\`?1:e?.role===\`thumb\`?2:e?.selectionLens?3:0;(t===2||t===3)&&u.uniform1f(s.uLensExpansion,e?.expansion??e?.lift??0),t===3&&r.uniform2f(s.uLensGive,e?.give?.[0]??1,e?.give?.[1]??1),u.uniform1i(s.uLensKind,t)}if(u.uniform1i(s.uPillEnd,C),C>0){let e=rt(l.box,w,C*4),n=rt(l.radii,T,C*4),i=rt(l.splits,E,C*4),o=rt(l.shape,D,C*4);e&&r.uniform4fv(s.uBox,w,0,C*4),n&&r.uniform4fv(s.uRadii,T,0,C*4),i&&r.uniform4fv(s.uSplits,E,0,C*4),o&&r.uniform4fv(s.uShape,D,0,C*4),s.uInterior&&(a.bodyEnd>1||a.bodyEnd===1&&t===this.programs[6])&&(A||e||n||i||o)&&this.setBodyBounds(s,a.bodyEnd),rt(l.tint,O,C*4)&&r.uniform4fv(s.uShapeTint,O,0,C*4),rt(l.light,this.light,C)&&r.uniform1fv(s.uShapeLight,this.light,0,C),rt(l.smoothing,this.smoothing,C)&&r.uniform1fv(s.uSmoothing,this.smoothing,0,C)}let j=Math.min(1,Math.max(0,e.opacity));u.uniform1f(s.uOpacity,j),this.setLighting(s,o);let M=o.shadow;u.uniform3f(s.uParams,Math.min(1,Math.max(0,o.dispersion)),Math.min(1,Math.max(0,o.dim)),M?M.color[3]:0),u.uniform2f(s.uSharp,o.sharp,o.rimSharp),u.uniform4f(s.uFace,o.lift,o.gain,o.curve,o.saturation);let N=o.tint;if(N?u.uniform4f(s.uTint,N[0],N[1],N[2],N[3]):u.uniform4f(s.uTint,0,0,0,0),s.uTintFlat&&u.uniform1f(s.uTintFlat,+!!o.tintFlat),this.setShadow(s,M),u.uniform1f(s.uCast,+!!e.cast),n){let[t,r,i,a]=e.scissor,[o,s,c,l]=n;this.strip(t,r,i,s),this.strip(t,l,i,a),this.strip(t,s,o,l),this.strip(c,s,i,l)}else r.drawArrays(r.TRIANGLES,0,3)}strip(e,t,n,r){if(e>=n||t>=r)return;let i=this.gl;c(i).scissor(e,t,n-e,r-t),i.drawArrays(i.TRIANGLES,0,3)}dispose(){for(let e=0;e<11;e+=1){let t=this.programs[e];t&&(this.gl.deleteProgram(t.program),this.programs[e]=null);let n=this.pending[e];n&&(g(this.gl,n),this.pending[e]=null)}b(this.gl,this.bar),this.gl.deleteTexture(this.empty)}};function at(e,t){return f(e,Xe[t].name,be,Ze[t])}var ot=\`#version 300 es
// What is behind one glass surface, in one texel: the mean luma of its backdrop, how much the
// luma varies (contrast), the share that is bright, and how much fine detail there is (luma
// steps between points 1.5 px apart: high over text, low over photos and flat color). The body
// box is sampled on a 16 x 16 grid, jittered per cell, which is plenty for statistics. One draw
// measures every surface over the same backdrop: texel x reads box x - uOffset.
precision highp float;
precision highp int;

uniform sampler2D uBackdrop;
uniform vec2 uViewport;
// each body's box in screen CSS px: left, top, right, bottom
uniform vec4 uBoxes[64];
// the texel of uBoxes[0]
uniform int uOffset;

out vec4 outColor;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const int GRID = 16;

void main() {
  vec4 box = uBoxes[int(gl_FragCoord.x) - uOffset];
  vec2 size = box.zw - box.xy;
  float sum = 0.0;
  float squares = 0.0;
  float bright = 0.0;
  float detail = 0.0;
  vec2 invViewport = 1.0 / uViewport;
  vec2 offset = 1.5 * invViewport;
  vec2 baseUv = box.xy * invViewport;
  vec2 stepUv = size / float(GRID) * invViewport;
  for (int y = 0; y < GRID; y += 1) {
    for (int x = 0; x < GRID; x += 1) {
      // A fixed jitter per cell (a cheap hash) keeps a regular grid from locking onto text lines.
      vec2 cell = vec2(float(x), float(y));
      vec2 jitter = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.3468, 11.135)))) * 43758.5453);
      vec2 uv = baseUv + (cell + jitter) * stepUv;
      float l = dot(texture(uBackdrop, uv).rgb, LUMA);
      float across = dot(texture(uBackdrop, uv + vec2(offset.x, 0.0)).rgb, LUMA);
      float down = dot(texture(uBackdrop, uv + vec2(0.0, offset.y)).rgb, LUMA);
      detail += abs(across - l) + abs(down - l);
      sum += l;
      squares += l * l;
      bright += step(0.6, l);
    }
  }
  float n = float(GRID * GRID);
  float mean = sum / n;
  float deviation = sqrt(max(squares / n - mean * mean, 0.0));
  outColor = vec4(mean, min(deviation * 2.0, 1.0), bright / n, min(detail / n * 2.0, 1.0));
}
\`;let st=[\`uBackdrop\`,\`uViewport\`,\`uBoxes\`,\`uOffset\`];var ct=class e{gl;program=null;u=null;linking;completion;linkPolledAt=-1/0;held=!1;target;idle=[];pending=[];ids=[];queued=[];boxes=/* @__PURE__ */ new Float32Array(256);bytes=/* @__PURE__ */ new Uint8Array(256);waiting=/* @__PURE__ */ new Map;lost=/* @__PURE__ */ new Set;gathering=!1;readAt=-1/0;scout=null;static begin(e){return f(e,\`measure\`,be,ot)}constructor(t,n){this.gl=t,this.linking=n??e.begin(t),this.completion=m(t),this.target=y(t,64,1);for(let e=0;e<3;e+=1){let e=t.createBuffer();this.idle.push({buffer:e,sync:null,ids:[],at:0})}}linked(){if(this.program)return!0;let e=this.linking;if(!e)return!1;if(this.completion!==null){if(this.held)return!1;let t=performance.now();if(t-this.linkPolledAt<4||(this.linkPolledAt=t,!h(this.gl,e,this.completion)))return!1}this.linking=null;let t=this.gl,n=p(t,e);return this.program=n,this.u=v(t,n,st),c(t).use(n),t.uniform1i(this.u.uBackdrop,0),!0}get busy(){return this.pending.length>0||this.waiting.size>0}nextPollMs(e){if(this.pending.length>0||this.waiting.size>0&&!this.program)return e;if(this.waiting.size>this.lost.size&&this.idle.length>0){let t=120-(performance.now()-this.readAt);return Math.max(e,Math.ceil(t))}return-1}ready(){return performance.now()-this.readAt>=120&&this.idle.length>0&&this.linked()}lose(e){this.lost.add(e)}lostFor(){return this.lost.size?Math.max(8,120-(performance.now()-this.readAt)):0}measure(e,t,n,r){if(!(n[2]-n[0]<1||n[3]-n[1]<1)){if(this.lost.delete(e),!this.gathering){if(performance.now()-this.readAt<120||this.idle.length===0||!this.linked()){this.waiting.set(e,{backdrop:t,box:n,viewport:r});return}this.gathering=!0}this.ids.length>=64?this.waiting.set(e,{backdrop:t,box:n,viewport:r}):(this.waiting.delete(e),this.ids.push(e),this.queued.push({backdrop:t,box:n,viewport:r}))}}cancelWaiting(e){this.lost.delete(e),this.waiting.delete(e)}awaits(e){return this.waiting.has(e)}forget(){let e=[...this.waiting.keys()];return this.waiting.clear(),this.lost.clear(),this.queued.length=0,this.ids=[],this.gathering=!1,e}flush(){if(this.sent(),this.gathering=!1,!this.ids.length)return;this.readAt=performance.now();let e=this.idle.pop();if(!e){this.ids=[],this.queued.length=0;return}let t=this.gl;this.draw(),c(t).readFrom(this.target.framebuffer),t.bindBuffer(t.PIXEL_PACK_BUFFER,e.buffer),t.bufferData(t.PIXEL_PACK_BUFFER,256,t.STREAM_READ),t.readPixels(0,0,64,1,t.RGBA,t.UNSIGNED_BYTE,0),t.bindBuffer(t.PIXEL_PACK_BUFFER,null),e.sync=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0),e.ids=this.ids,e.at=this.readAt,this.ids=[],this.pending.push(e),t.flush()}draw(){let e=this.gl,t=this.queued,n=this.program,r=this.u;if(!n||!r){t.length=0;return}let i=c(e);i.framebuffer(this.target.framebuffer),i.viewport(0,0,64,1),i.blend(!1),i.use(n);for(let n=0;n<t.length;){let a=t[n],o=n+1;for(;o<t.length;){let e=t[o];if(e.backdrop!==a.backdrop||e.viewport.width!==a.viewport.width||e.viewport.height!==a.viewport.height)break;o+=1}let s=o-n;for(let e=0;e<s;e+=1){let r=t[n+e].box,i=e*4;this.boxes[i]=r[0],this.boxes[i+1]=r[1],this.boxes[i+2]=r[2],this.boxes[i+3]=r[3]}i.scissor(n,0,s,1),i.texture(0,a.backdrop),i.uniform2f(r.uViewport,a.viewport.width,a.viewport.height),i.uniform1i(r.uOffset,n),e.uniform4fv(r.uBoxes,this.boxes,0,s*4),e.drawArrays(e.TRIANGLES,0,3),n=o}t.length=0}sent(){this.scout&&this.gl.deleteSync(this.scout.sync),this.scout=null}clear(e,t){let n=this.gl,r=this.scout;if(r){if(n.getSyncParameter(r.sync,n.SYNC_STATUS)!==n.SIGNALED)return!1;if(this.sent(),t||e-r.at<=9)return!0}return!t&&!this.look(e)}look(e){let t=this.gl,n=t.fenceSync(t.SYNC_GPU_COMMANDS_COMPLETE,0);return n&&(this.scout={sync:n,at:e},t.flush()),!!n}leave(){this.pending.length&&!this.gl.isContextLost()&&(this.sent(),this.look(performance.now()))}collect(e=!1){let t=this.gl;if(t.isContextLost())return[];if(!e&&this.waiting.size>this.lost.size&&this.idle.length>0&&performance.now()-this.readAt>=120){let e=[...this.waiting].filter(([e])=>!this.lost.has(e));for(let[t]of e)this.waiting.delete(t);for(let[t,{backdrop:n,box:r,viewport:i}]of e)this.measure(t,n,r,i);this.flush()}let n=[],r=this.bytes,i=!1;for(;this.pending.length&&!t.isContextLost();){let a=this.pending[0],o=a.sync;if(o&&t.getSyncParameter(o,t.SYNC_STATUS)!==t.SIGNALED)break;let s=performance.now();if(!i&&!(i=this.clear(s,e))&&s-a.at<3e3)break;this.pending.shift(),o&&t.deleteSync(o),a.sync=null,t.bindBuffer(t.PIXEL_PACK_BUFFER,a.buffer),t.getBufferSubData(t.PIXEL_PACK_BUFFER,0,r),t.bindBuffer(t.PIXEL_PACK_BUFFER,null),a.ids.forEach((e,t)=>{n.push({id:e,luma:(r[t*4]??0)/255,contrast:(r[t*4+1]??0)/255,bright:(r[t*4+2]??0)/255,detail:(r[t*4+3]??0)/255})}),a.ids=[],this.idle.push(a)}return n}reset(){let e=this.gl;this.sent(),this.forget(),this.readAt=-1/0;for(let t of this.pending)t.sync&&e.deleteSync(t.sync),t.sync=null,t.ids=[],this.idle.push(t);this.pending.length=0}dispose(){let e=this.gl;this.sent();for(let t of[...this.idle,...this.pending])t.sync&&e.deleteSync(t.sync),e.deleteBuffer(t.buffer);this.idle.length=0,this.pending.length=0,b(e,this.target),this.program&&e.deleteProgram(this.program),g(e,this.linking),this.program=null,this.linking=null}},lt=\`#version 300 es
// Paints one display list item: a rounded, bordered box, its outer box-shadows, or a bitmap,
// clipped by its chain of (rounded) clips. Output is premultiplied, blended ONE, 1 - SRC_ALPHA.
precision highp float;
precision highp int;

in vec2 vPoint;
flat in vec4 vRect;
flat in vec4 vRadii;
flat in vec4 vPaint;
flat in vec4 vExtra;
flat in vec4 vInk;
flat in int vKind;
flat in int vClip;
flat in float vOpacity;
flat in float vPixel;
flat in vec2 vBase;

uniform highp sampler2D uScroll;
uniform highp sampler2D uClips;
uniform sampler2D uPage[4];
uniform sampler2D uOverlayBackdrop;
uniform vec2 uOverlayOrigin;

out vec4 outColor;

// Signed distance to a rounded box centred at the origin, radii clockwise from the top left
// (y grows downwards).
// Coast: a negative radius is a continuous corner, the curve of \\\`corners.glsl\\\` as CSS draws it (\\\`tokens/corners.css\\\`):
// a superellipse that reaches further along the edges and passes the same point halfway.
float continuousBox(vec2 p, vec2 halfSize, float radius) {
  float room = min(halfSize.x, halfSize.y);
  radius = max(min(radius, room), 1e-3);
  float ease = clamp(room / radius - 1.0, 0.0, 0.8125);
  float reach = radius * (1.0 + ease);
  vec2 q = abs(p) - halfSize + reach;
  if (min(q.x, q.y) <= 0.0) return max(q.x, q.y) - reach;
  float n = 0.6931472 / -log(1.0 - 0.2928932 / (1.0 + ease));
  vec2 u = q / reach;
  float m = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  return reach * (m - 1.0) / length(pow(u / m, vec2(n - 1.0)));
}

float roundedBox(vec2 p, vec2 halfSize, vec4 radii) {
  float radius = p.x < 0.0 ? (p.y < 0.0 ? radii.x : radii.w) : (p.y < 0.0 ? radii.y : radii.z);
  if (radius < 0.0) return continuousBox(p, halfSize, -radius);
  radius = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float cover(float d) {
  return clamp(0.5 - d / vPixel, 0.0, 1.0);
}

// Abramowitz-Stegun erf: the share of a Gaussian blob past a straight edge.
float gaussianEdge(float x) {
  float a = abs(x) * 0.70710678;
  float t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  float e = 1.0 - 1.0 / (t * t * t * t);
  return 0.5 * (1.0 + sign(x) * e);
}

vec2 scrollOffset(int index) {
  return texelFetch(uScroll, ivec2(index % 1024, index / 1024), 0).xy;
}

// Vertices follow the rectangle table; the texture has 256 three-texel clip slots per row.
vec2 clipVertex(int index) {
  return texelFetch(uClips, ivec2(index % 768, index / 768), 0).xy;
}

float polygonCoverage(vec2 p, int start, int count, bool evenOdd) {
  float edgeSq = 1e20;
  int winding = 0;
  vec2 a = clipVertex(start + count - 1);
  for (int i = 0; i < 64; i++) {
    if (i >= count) break;
    vec2 b = clipVertex(start + i);
    vec2 segment = b - a;
    vec2 point = p - a;
    float u = clamp(dot(point, segment) / max(dot(segment, segment), 1e-8), 0.0, 1.0);
    vec2 gap = point - u * segment;
    edgeSq = min(edgeSq, dot(gap, gap));
    float side = segment.x * point.y - segment.y * point.x;
    if (a.y <= p.y && b.y > p.y && side > 0.0) winding += 1;
    if (a.y > p.y && b.y <= p.y && side < 0.0) winding -= 1;
    a = b;
  }
  bool inside = evenOdd ? (abs(winding) % 2) != 0 : winding != 0;
  return cover(sqrt(edgeSq) * (inside ? -1.0 : 1.0));
}

float maskCoverage(vec2 p, int start, int count) {
  vec3 axis = texelFetch(uClips, ivec2(start % 768, start / 768), 0).xyz;
  float t = dot(p, axis.xy) + axis.z;
  vec2 prev = clipVertex(start + 1);
  if (t < prev.x) return prev.y;
  for (int i = 1; i < 16; i++) {
    if (i >= count) break;
    vec2 next = clipVertex(start + 1 + i);
    // Equal positions encode a hard stop. At that position the latter alpha wins.
    if (t < next.x) return mix(prev.y, next.y, (t - prev.x) / (next.x - prev.x));
    prev = next;
  }
  return prev.y;
}

float clipCoverage(vec2 p) {
  float amount = 1.0;
  int index = vClip;
  for (int depth = 0; depth < 8; depth += 1) {
    if (index < 0) break;
    ivec2 at = ivec2((index % 256) * 3, index / 256);
    vec4 rect = texelFetch(uClips, at, 0);
    vec4 radii = texelFetch(uClips, at + ivec2(1, 0), 0);
    vec4 link = texelFetch(uClips, at + ivec2(2, 0), 0);
    vec2 shift = scrollOffset(int(link.x + 0.5)) - vBase;
    vec2 local = p - rect.xy - shift;
    if (link.w != 0.0 && any(lessThanEqual(rect.zw, vec2(0.0)))) return 0.0;
    if (link.w > 128.0) {
      amount *= cover(roundedBox(local - rect.zw * 0.5, rect.zw * 0.5, vec4(0.0)));
      if (amount <= 0.0) return 0.0;
      amount *= maskCoverage(local, int(link.z), int(link.w) - 128);
    } else if (link.w != 0.0)
      amount *= polygonCoverage(local, int(link.z), int(abs(link.w)), link.w < 0.0);
    else
      amount *= cover(roundedBox(local - rect.zw * 0.5, rect.zw * 0.5, radii));
    if (amount <= 0.0) return 0.0;
    index = int(link.y + (link.y < 0.0 ? -0.5 : 0.5));
  }
  return amount;
}

void main() {
  vec2 halfSize = vRect.zw * 0.5;
  vec2 p = vPoint - vRect.xy - halfSize;
  vec4 color;
  if (vKind == 1) {
    vec2 along = clamp((vPoint - vRect.xy) / max(vRect.zw, vec2(1e-4)), 0.0, 1.0);
    // Stay half a texel inside the source rect so filtering never reads a neighbour.
    vec2 low = min(vPaint.xy, vPaint.zw) + vExtra.xy * 0.5;
    vec2 high = max(vPaint.xy, vPaint.zw) - vExtra.xy * 0.5;
    vec2 uv = clamp(mix(vPaint.xy, vPaint.zw, along), low, high);
    // Sampler arrays require constant indices in GLSL ES 3.00. The choice is flat
    // over each quad, and every atlas page has only level zero and linear filtering.
    int page = int(vExtra.z);
    if (page == 0) color = texture(uPage[0], uv);
    else if (page == 1) color = texture(uPage[1], uv);
    else if (page == 2) color = texture(uPage[2], uv);
    else color = texture(uPage[3], uv);
    // Most bitmaps (text runs) are square: no rounded box to cover.
    if (any(notEqual(vRadii, vec4(0.0)))) color *= cover(roundedBox(p, halfSize, vRadii));
  } else if (vKind == 2) {
    float outer = cover(roundedBox(p, halfSize, vRadii));
    float spread = vExtra.y;
    vec4 radii = vec4(
      sign(vRadii.x) * max(abs(vRadii.x) + spread, 0.0),
      sign(vRadii.y) * max(abs(vRadii.y) + spread, 0.0),
      sign(vRadii.z) * max(abs(vRadii.z) + spread, 0.0),
      sign(vRadii.w) * max(abs(vRadii.w) + spread, 0.0));
    float d = roundedBox(p - vExtra.zw, max(halfSize + spread, vec2(0.0)), radii);
    float shade = vExtra.x > 0.0 ? 1.0 - gaussianEdge(d / vExtra.x) : cover(d);
    // An outer shadow only shows outside the border box it belongs to.
    color = vInk * shade * (1.0 - outer);
  } else {
    float outer = cover(roundedBox(p, halfSize, vRadii));
    vec4 border = vExtra;
    vec4 fill = vPaint * outer;
    if (max(max(border.x, border.y), max(border.z, border.w)) > 0.0) {
      vec2 innerLow = vec2(border.w, border.x);
      vec2 innerSize = max(vRect.zw - vec2(border.y + border.w, border.x + border.z), vec2(0.0));
      vec4 innerRadii = sign(vRadii) * max(abs(vRadii) - vec4(max(border.w, border.x), max(border.x, border.y), max(border.y, border.z), max(border.z, border.w)), vec4(0.0));
      float inner = innerSize.x > 0.0 && innerSize.y > 0.0
        ? cover(roundedBox(vPoint - vRect.xy - innerLow - innerSize * 0.5, innerSize * 0.5, innerRadii))
        : 0.0;
      vec4 ring = vInk * max(outer - inner, 0.0);
      color = ring + fill * (1.0 - ring.a);
    } else {
      color = fill;
    }
  }
  // Empty bitmap texels and the masked centre of an outer shadow stay zero
  // under every clip. Avoid the chain of dependent texture reads there.
  float clipped = 1.0;
  if (vClip >= 0 && any(notEqual(color, vec4(0.0)))) clipped = clipCoverage(vPoint);
  color *= vOpacity * clipped;
  if (vKind == 3 && color.a > 0.0) {
    vec4 destination = texelFetch(uOverlayBackdrop, ivec2(gl_FragCoord.xy - uOverlayOrigin), 0);
    if (destination.a > 0.0) {
      vec3 base = destination.rgb / destination.a;
      vec3 source = color.rgb / color.a;
      vec3 mixed = mix(2.0 * base * source,
        1.0 - 2.0 * (1.0 - base) * (1.0 - source), greaterThan(base, vec3(0.5)));
      // The blend only applies over the destination's covered fraction; output remains
      // premultiplied and uses source-over, including the edge's original CSS opacity.
      color.rgb = mix(color.rgb, mixed * color.a, destination.a);
    }
  }
  outColor = color;
}
\`,ut=\`#version 300 es
// Display list items as instanced quads (four vertices from gl_VertexID, no vertex buffer).
// Items are captured in viewport CSS px. Each frame they shift by how far their scroller has
// moved, and items owned by a glass surface also follow that surface (anchor -> now).
precision highp float;
precision highp int;

layout(location = 0) in vec4 aRect;
layout(location = 1) in vec4 aRadii;
// box: fill; bitmap: uv rect in its atlas page (all colors premultiplied)
layout(location = 2) in vec4 aPaint;
// box: border widths (top, right, bottom, left); shadow: sigma, spread, x, y; bitmap: 1 / page size, sampler index
layout(location = 3) in vec4 aExtra;
// box: border color; shadow: color
layout(location = 4) in vec4 aInk;
// kind, clip index (-1 none), scroller index, opacity
layout(location = 5) in vec4 aMeta;
// the owner's screen origin and scale when the item was captured
layout(location = 6) in vec4 aAnchor;
// owner slot (0: the page)
layout(location = 7) in vec4 aOwner;

uniform highp sampler2D uScroll;
uniform highp sampler2D uOwners;
uniform highp sampler2D uClips;
// 0: the target is the viewport; 1: the target is one surface's own canvas space (labels)
uniform int uSpace;
// label space: where local (0, 0) of the surface lands, in CSS px (the bleed)
uniform vec2 uLocalOrigin;
// target device px per CSS px
uniform float uScale;
// target size in device px
uniform vec2 uTarget;
// target region in device px [x0, y0, x1, y1]; quads wholly outside are culled
uniform vec4 uCull;
// 1: draw only the page's items in the scrollers the scroll table marks (its third number)
uniform int uOnly;

out vec2 vPoint;
flat out vec4 vRect;
flat out vec4 vRadii;
flat out vec4 vPaint;
flat out vec4 vExtra;
flat out vec4 vInk;
flat out int vKind;
flat out int vClip;
flat out float vOpacity;
flat out float vPixel;
flat out vec2 vBase;

// xy: how far the scroller has moved; z: 1 when it is marked (see uOnly).
vec3 scrollerAt(int index) {
  return texelFetch(uScroll, ivec2(index % 1024, index / 1024), 0).xyz;
}

// The item's clip chain against its whole quad [low, high] (item space), walked as
// items.frag's clipCoverage walks it: at most 8 clips. Returns -2 when one clip leaves every
// fragment of the quad uncovered, else the chain to apply per fragment, with the clips at its
// head that cover every fragment fully peeled off (-1 when they all do). \\\`margin\\\` keeps both
// tests at least two output pixels clear of any edge's anti-aliasing.
int clipChain(int first, vec2 base, vec2 low, vec2 high, float margin) {
  int index = first;
  int start = first;
  bool peeling = true;
  for (int depth = 0; depth < 8; depth += 1) {
    if (index < 0) return start;
    ivec2 at = ivec2((index % 256) * 3, index / 256);
    vec4 rect = texelFetch(uClips, at, 0);
    vec4 radii = texelFetch(uClips, at + ivec2(1, 0), 0);
    // Coast: a continuous corner reaches further along its edges.
    radii = max(radii, -1.8125 * radii);
    vec4 link = texelFetch(uClips, at + ivec2(2, 0), 0);
    vec2 cMin = rect.xy + scrollerAt(int(link.x + 0.5)).xy - base;
    vec2 cMax = cMin + rect.zw;
    // Wholly outside: the rounded box distance is at least the margin, so cover() is 0.
    if (high.x <= cMin.x - margin || high.y <= cMin.y - margin || low.x >= cMax.x + margin || low.y >= cMax.y + margin) return -2;
    int next = int(link.y + (link.y < 0.0 ? -0.5 : 0.5));
    // Wholly inside: inside the rect shrunk by the margin and clear of every corner's square
    // (radius plus margin) the distance is at most -margin, so cover() is exactly 1.
    vec2 inLow = cMin + margin;
    vec2 inHigh = cMax - margin;
    bool inside = low.x >= inLow.x && low.y >= inLow.y && high.x <= inHigh.x && high.y <= inHigh.y
      && !(low.x < inLow.x + radii.x && low.y < inLow.y + radii.x)
      && !(high.x > inHigh.x - radii.y && low.y < inLow.y + radii.y)
      && !(high.x > inHigh.x - radii.z && high.y > inHigh.y - radii.z)
      && !(low.x < inLow.x + radii.w && high.y > inHigh.y - radii.w);
    if (peeling && inside && link.w == 0.0) start = next;
    else peeling = false;
    index = next;
  }
  // A chain longer than 8 keeps its start, so the fragment walks the same 8 clips.
  return index < 0 ? start : first;
}

void main() {
  int kind = int(aMeta.x + 0.5);
  int slot = int(aOwner.x + 0.5);
  vec4 now = slot > 0 ? texelFetch(uOwners, ivec2(0, slot), 0) : vec4(0.0, 0.0, 1.0, 1.0);
  vec2 base = slot > 0 ? texelFetch(uOwners, ivec2(1, slot), 0).xy : vec2(0.0);
  // Item space: capture coordinates plus scrolling. An owned item moves with its surface, so
  // the scrolling the surface itself already shows (its base scroller) is taken out.
  vec3 scroller = scrollerAt(int(aMeta.z + 0.5));
  vec2 shift = scroller.xy - base;
  vec4 rect = vec4(aRect.xy + shift, aRect.zw);

  // Item space -> target CSS px is a scale and an offset.
  vec2 scale = vec2(1.0);
  vec2 offset = vec2(0.0);
  if (slot > 0) {
    vec2 anchorScale = max(aAnchor.zw, vec2(1e-4));
    if (uSpace == 1) {
      scale = 1.0 / anchorScale;
      offset = uLocalOrigin - aAnchor.xy * scale;
    } else {
      scale = now.zw / anchorScale;
      offset = now.xy - aAnchor.xy * scale;
    }
  } else if (uSpace == 1) {
    offset = uLocalOrigin;
  }
  float pixel = 1.0 / (uScale * min(scale.x, scale.y));

  float grow = 0.0;
  if (kind == 0 || kind == 3) grow = pixel;
  if (kind == 2) grow = aExtra.y + 3.0 * aExtra.x + max(abs(aExtra.z), abs(aExtra.w)) + pixel;
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 origin = rect.xy - grow;
  vec2 span = rect.zw + 2.0 * grow;
  vec2 point = origin + corner * span;

  vec2 low = (origin * scale + offset) * uScale;
  vec2 high = ((origin + span) * scale + offset) * uScale;
  bool outside = high.x <= uCull.x || high.y <= uCull.y || low.x >= uCull.z || low.y >= uCull.w || aMeta.w <= 0.0;
  if (uOnly == 1 && (slot > 0 || scroller.z < 0.5)) outside = true;
  int clip = int(aMeta.y + (aMeta.y < 0.0 ? -0.5 : 0.5));
  if (!outside && clip >= 0) {
    // The fragment's point never leaves the quad by more than a pixel (multisampling); a whole
    // pixel past that, plus a float margin, both clip tests stay exact.
    clip = clipChain(clip, base, origin, origin + span, 2.0 * pixel + 0.0625);
    if (clip == -2) outside = true;
  }
  vec2 target = (point * scale + offset) * uScale;
  // Targets are stored top row first, so CSS y grows with clip-space y.
  gl_Position = outside ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(target / uTarget * 2.0 - 1.0, 0.0, 1.0);

  vPoint = point;
  vRect = rect;
  vRadii = aRadii;
  vPaint = aPaint;
  vExtra = aExtra;
  vInk = aInk;
  vKind = kind;
  vClip = clip;
  vOpacity = aMeta.w;
  vPixel = pixel;
  vBase = base;
}
\`;let dt=[\`uScroll\`,\`uOwners\`,\`uClips\`,\`uPage\`,\`uOverlayBackdrop\`,\`uOverlayOrigin\`,\`uSpace\`,\`uLocalOrigin\`,\`uScale\`,\`uTarget\`,\`uCull\`,\`uOnly\`];function ft(e,t,n,r,i,a){let o=(i[0]-1)/r,s=(i[1]-1)/r,c=(i[2]+1)/r,l=(i[3]+1)/r,u=[],d=-1,f=-1,p=-1;for(let i of e)for(let e=i.start;e<i.start+i.count;e+=1){let m=e*32;if(!(t[m+23]>0))continue;let h=t[m+22]*4;if(a&&!(n[h+2]>=.5))continue;let g=t[m+20],_=0;g===0||g===3?_=1/r:g===2&&(_=t[m+13]+3*t[m+12]+Math.max(Math.abs(t[m+14]),Math.abs(t[m+15]))+1/r);let v=t[m]+(n[h]??0)-_,y=t[m+1]+(n[h+1]??0)-_;if(v>=c||y>=l||v+t[m+2]+2*_<=o||y+t[m+3]+2*_<=s)continue;if(i.overlay){d>=0&&u.push({start:d,count:f-d,page:p}),u.push(i),d=-1,p=-1;continue}let b=g===1?i.page:-1;d>=0&&b>=0&&p>=0&&b!==p&&(u.push({start:d,count:f-d,page:p}),d=-1,p=-1),d<0&&(d=e),b>=0&&(p=b),f=e+1}return d>=0&&u.push({start:d,count:f-d,page:p}),u}var pt=class e{gl;program;u;vaos=/* @__PURE__ */ new Map;buffer;scroll;scrollOnly;owners;clips;empty;overlayTexture=null;overlayWidth=0;overlayHeight=0;groups=/* @__PURE__ */ new Map;data=/* @__PURE__ */ new Float32Array;clipVersion=-1;frameScroll=/* @__PURE__ */ new Float32Array(4);frameScrollVersion=NaN;uploadedScrollVersion=NaN;frameOwners=null;ownersStale=!1;static begin(e){return f(e,\`item\`,ut,lt)}constructor(t,n){this.gl=t,this.program=p(t,n??e.begin(t)),this.u=v(t,this.program,dt),this.buffer=t.createBuffer(),this.scroll=new S(t,1024,4),this.scrollOnly=new S(t,1024,4),this.owners=new S(t,2,5),this.clips=new S(t,768,6),this.empty=t.createTexture(),c(t).texture(0,this.empty),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,1,1,0,t.RGBA,t.UNSIGNED_BYTE,/* @__PURE__ */ new Uint8Array(4)),c(t).use(this.program),t.uniform1i(this.u.uScroll,4),t.uniform1i(this.u.uOwners,5),t.uniform1i(this.u.uClips,6),t.uniform1i(this.u.uOverlayBackdrop,11),t.uniform1iv(this.u.uPage,Int32Array.from({length:4},(e,t)=>7+t)),this.scroll.upload(/* @__PURE__ */ new Float32Array(4),1),this.scrollOnly.upload(/* @__PURE__ */ new Float32Array(4),1),this.owners.upload(/* @__PURE__ */ new Float32Array(8),2),this.clips.upload(/* @__PURE__ */ new Float32Array(12),3)}clearVaos(){let e=this.gl;for(let t of this.vaos.values())e.deleteVertexArray(t);this.vaos.clear()}vaoFor(e){let t=this.vaos.get(e);if(t)return t;this.vaos.size>=1024&&this.clearVaos();let n=this.gl,r=n.createVertexArray();n.bindVertexArray(r),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);for(let t=0;t<8;t+=1)n.enableVertexAttribArray(t),n.vertexAttribDivisor(t,1),n.vertexAttribPointer(t,4,n.FLOAT,!1,128,e*128+t*16);return this.vaos.set(e,r),r}sync(e,t,n){let r=this.gl,{data:i,groups:a,rebuilt:o,dirtyStart:s,dirtyEnd:c}=e.instances(t);if(this.data=i,o?(r.bindBuffer(r.ARRAY_BUFFER,this.buffer),r.bufferData(r.ARRAY_BUFFER,i.byteLength?i:/* @__PURE__ */ new Float32Array(32),r.DYNAMIC_DRAW),this.groups=a):c>s&&(r.bindBuffer(r.ARRAY_BUFFER,this.buffer),r.bufferSubData(r.ARRAY_BUFFER,s*32*4,i.subarray(s*32,c*32))),n!==this.clipVersion){let t=e.clipData();this.clips.upload(t,t.length/4),this.clipVersion=n}}setFrame(e,t,n){this.frameScroll=e,this.frameScrollVersion=t,this.frameOwners=n,this.ownersStale=!0}hasItems(e){return(this.groups.get(e)?.count??0)>0}paint(e,t,n,r){let i=this.groups.get(e);if(!i||i.count===0)return;let a=e===0&&n.space===0?ft(i.runs,this.data,n.only??this.frameScroll,n.scale,n.region,n.only!==void 0):i.runs;if(!a.length||!this.beginPaint(e!==0,t,n))return;let o=this.gl;for(let i of a)this.drawRun(i,r,t,n,e);o.bindVertexArray(null)}paintMany(e,t,n,r){if(!e.length||!this.beginPaint(!0,t,n))return;let i=this.gl;for(let i=0;i<e.length;i+=1){let a=this.groups.get(e[i]);if(a&&a.count!==0)for(let o of a.runs)this.drawRun(o,r,t,n,e[i])}i.bindVertexArray(null)}drawRun(e,t,n,r,i){if(e.overlay&&!this.copyOverlayBackdrop(e,n,r,i))return;let a=this.gl,o=c(a),s=Math.max(0,e.page);for(let e=0;e<4;e+=1)o.texture(7+e,t.texture(s+e)??this.empty);a.bindVertexArray(this.vaoFor(e.start)),a.drawArraysInstanced(a.TRIANGLE_STRIP,0,4,e.count)}copyOverlayBackdrop(e,t,n,r){let[i,a,o,s]=n.region,l=i,u=a,d=o,f=s;if(r===0&&n.space===0){let t=this.data,r=e.start*32,c=t[r+22]*4,p=n.only??this.frameScroll,m=(t[r]+(p[c]??0))*n.scale,h=(t[r+1]+(p[c+1]??0))*n.scale;l=Math.max(i,Math.floor(m)-2),u=Math.max(a,Math.floor(h)-2),d=Math.min(o,Math.ceil(m+t[r+2]*n.scale)+2),f=Math.min(s,Math.ceil(h+t[r+3]*n.scale)+2)}let p=d-l,m=f-u;if(p<=0||m<=0)return!1;let h=this.gl,g=c(h),_=this.overlayTexture??=h.createTexture();return g.texture(11,_,!0),(p>this.overlayWidth||m>this.overlayHeight)&&(this.overlayWidth=Math.max(p,this.overlayWidth),this.overlayHeight=Math.max(m,this.overlayHeight),h.texImage2D(h.TEXTURE_2D,0,h.RGBA8,this.overlayWidth,this.overlayHeight,0,h.RGBA,h.UNSIGNED_BYTE,null),x(h,h.NEAREST)),g.readFrom(t.framebuffer),h.copyTexSubImage2D(h.TEXTURE_2D,0,0,0,l,u,p,m),g.uniform2f(this.u.uOverlayOrigin,l,u),!0}reset(){this.clearVaos(),this.groups=/* @__PURE__ */ new Map,this.clipVersion=-1,this.frameScrollVersion=NaN,this.uploadedScrollVersion=NaN,this.frameOwners=null,this.ownersStale=!1}dispose(){let e=this.gl;this.clearVaos(),e.deleteBuffer(this.buffer),e.deleteTexture(this.empty),e.deleteTexture(this.overlayTexture),this.scroll.dispose(),this.scrollOnly.dispose(),this.owners.dispose(),this.clips.dispose(),e.deleteProgram(this.program)}beginPaint(e,t,n){let r=this.gl,[i,a,o,s]=n.region;if(o<=i||s<=a)return!1;if(!n.only&&this.uploadedScrollVersion!==this.frameScrollVersion){let e=this.frameScroll;this.scroll.upload(e,Math.max(1,e.length/4)),this.uploadedScrollVersion=this.frameScrollVersion}if(e&&this.ownersStale&&this.frameOwners){let e=this.frameOwners();this.owners.upload(e,Math.max(2,e.length/4)),this.ownersStale=!1}let l=c(r);l.framebuffer(t.framebuffer),l.viewport(0,0,t.width,t.height),l.scissor(i,a,o-i,s-a),l.blend(!0),l.use(this.program);let u=this.u;return l.uniform1i(u.uSpace,n.space),l.uniform2f(u.uLocalOrigin,n.localOrigin[0],n.localOrigin[1]),l.uniform1f(u.uScale,n.scale),l.uniform2f(u.uTarget,t.width,t.height),l.uniform4f(u.uCull,i,a,o,s),l.uniform1i(u.uOnly,+!!n.only),n.only?(this.scrollOnly.upload(n.only,Math.max(1,n.only.length/4)),l.texture(4,this.scrollOnly.texture)):l.texture(4,this.scroll.texture),l.texture(5,this.owners.texture),l.texture(6,this.clips.texture),l.texture(11,this.overlayTexture??this.empty),!0}},mt=class{canvas;gl;onPage;picture;list=new H;atlas;gpu=null;starting=null;slots=/* @__PURE__ */ new Map;kept=/* @__PURE__ */ new Map;facts=/* @__PURE__ */ new Map;page={target:null,signature:\`\`,valid:[],usedAt:0,paintedAt:-1/0};layers=[];past=0;sideways=!1;line=null;sceneWidth=0;sceneHeight=0;scrollVersion=0;lastOffsets=/* @__PURE__ */ new Float32Array;frameIndex=0;compactedAt=-1/0;recentWidths=/* @__PURE__ */ new Float64Array(60);recentHeights=/* @__PURE__ */ new Float64Array(60);recentCount=0;recentNext=0;maxTexture;maxCanvas;byId=/* @__PURE__ */ new Map;planned=/* @__PURE__ */ new Set;regions=/* @__PURE__ */ new Map;active=/* @__PURE__ */ new Set;spots=/* @__PURE__ */ new Map;frostNeed=/* @__PURE__ */ new Map;frosts=/* @__PURE__ */ new Map;drawn=[];jobs=[];sortedJobs=[];textureOrder=/* @__PURE__ */ new Map;ownerById=/* @__PURE__ */ new Map;ownerBuf=/* @__PURE__ */ new Float32Array;constructor(e,t,n,r=()=>e.transferToImageBitmap()){this.canvas=e,this.gl=t,this.onPage=n,this.picture=r,this.atlas=new E(t),this.maxTexture=t.getParameter(t.MAX_TEXTURE_SIZE);let i=t.getParameter(t.MAX_VIEWPORT_DIMS);this.maxCanvas=Math.min(this.maxTexture,i[0]??4096,i[1]??4096,8192),this.starting=ht(t),m(t)===null&&this.start()}start(){if(this.gpu)return!0;let e=this.starting;if(!e||this.gl.isContextLost())return!1;let t=m(this.gl);for(let n of[e.item,e.frost.down,e.frost.blur,e.glass])if(!h(this.gl,n,t))return!1;return this.starting=null,this.gpu=gt(this.gl,e),!0}warm(e){let t=this.gpu?.glass;if(!t||this.gl.isContextLost())return!1;if(t.busy)return!0;if(!e&&t.parallel)for(;t.warmNext(Je););let n=t.settle();return t.rehearse()||n?!0:!!t.warmNext(e?qe(e):Je)}prepared(){let e=this.gpu?.glass;return e?.parallel?this.gl.isContextLost()||e.busy?!1:(e.warmNext(Ye),!e.settle()&&!e.rehearse(Ye)):!0}mark(){this.gpu?.glass.mark()}get startPending(){return this.starting!==null&&!this.gl.isContextLost()}get linksInBackground(){return this.gpu?.glass.parallel??!1}attach(e,t,n=!1){let r=kt(e,t,n);if(n){let t=this.slots.get(e);t&&(t.cast={...r,lo:NaN,hi:NaN})}else this.detach(e),this.slots.set(e,{...r,cast:null,signatureLo:NaN,signatureHi:NaN,stillLo:NaN,stillHi:NaN,drawnAt:-1/0,seenFrame:NaN,seenAt:-1/0,under:/* @__PURE__ */ new Map,labels:null,labelSignature:\`\`,shown:null,calmLo:NaN,calmHi:NaN,right:A,stamp:0,below:Mt})}detach(e){this.kept.delete(e),this.facts.delete(e);let t=this.slots.get(e);t&&(b(this.gl,t.labels),this.slots.delete(e))}complete(e){let t=e.surfaces,n=0;for(let e of t){let t=this.kept.get(e.id),r=e.material??t?.material,i=e.shapes??t?.shapes;!r||!i?n+=1:(t?(t.material=r,t.shapes=i):this.kept.set(e.id,{material:r,shapes:i}),e.material=r,e.shapes=i)}let r=n?e.surfaces.filter(e=>e.material&&e.shapes):e.surfaces;return{...e,surfaces:r}}display(e){this.list.apply(e,this.atlas);let t=performance.now();t-this.compactedAt>1e3&&this.atlas.compact()&&(this.compactedAt=t);for(let e of this.atlas.dropped)console.warn(\`liquid-glass: bitmap \${e} does not fit the texture atlas and is not drawn\`);this.atlas.dropped.clear()}lose(){this.starting=null,this.gpu=null}restore(e){l(e),this.gl=e,this.atlas.restore(e),this.list.invalidate(),this.page={target:null,signature:\`\`,valid:[],usedAt:0,paintedAt:-1/0},this.layers=[],this.line=null,this.sceneWidth=0,this.sceneHeight=0;for(let e of this.slots.values())Rt(e),e.labels=null,e.labelSignature=\`\`;this.starting=ht(e);let t=this.starting;this.starting=null,this.gpu=gt(e,t)}get measuring(){return this.gpu?.meter.busy??!1}nextReadingPollMs(e){return this.gpu?.meter.nextPollMs(e)??-1}left(){this.gpu?.meter.leave()}readings(e=!1){let t=this.gpu;return!t||this.gl.isContextLost()||(t.meter.held=t.glass.busy)?[]:t.meter.collect(e)}get ready(){return this.gpu?.backlog.ready(performance.now())??!0}get lost(){return this.gpu===null||this.gl.isContextLost()}render(e){this.gpu&&(this.gpu.meter.held=this.gpu.glass.busy);let t=this.draw(e);return this.onPage||(t.copy+=this.present()),t}present(){if(!this.drawn.length)return 0;let e=performance.now();for(let{bitmap:e,copies:t}of this.drawn){for(let n of t)this.copy(e,n);e.close()}return this.drawn.length=0,performance.now()-e}takePictures(){return this.drawn.splice(0).map(({bitmap:e,copies:t})=>({bitmap:e,parts:t.map(({slot:e,...t})=>({...t,surface:e.surface,cast:e.shadow}))}))}discard(){for(let{bitmap:e}of this.drawn)e.close();this.drawn.length=0}draw(e){this.discard();let t={underlay:0,frost:0,glass:0,copy:0,surfaces:0,partial:0,pixels:0,held:0},n=this.gpu;if(!n||this.gl.isContextLost())return t;let r=this.gl;this.frameIndex+=1,n.frost.beginFrame(),this.settle(performance.now(),!0);let{width:i,height:a,dpr:o}=e.viewport;if(i<=0||a<=0)return t;for(let t of e.surfaces)this.past=Math.max(this.past,Math.min(96,Math.ceil(this.factsFor(t).material.frostReach/16)*16));let s=this.past,[l,u,d,f]=e.viewport.page??[0,0,i,a];this.sideways||=l<0||d>i+1;let p=this.sideways?s:0,m=i+2*p,h=a+2*s,g=[p,s,p+i,s+a],_=e=>({...e,screen:{...e.screen,x:e.screen.x+p,y:e.screen.y+s}}),v=e.surfaces.map(_),y=[Math.max(0,l+p),Math.max(0,u+s),Math.min(m,d+p),Math.min(h,f+s)],b=Math.min(o,this.maxTexture/m,this.maxTexture/h),x=Math.max(1,Math.round(m*b)),S=Math.max(1,Math.round(h*b));(x!==this.sceneWidth||S!==this.sceneHeight)&&this.resizeScene(x,S);let C=[0,0,m,h],w=performance.now(),T=w,E={width:m,height:h},D=this.list.scrollOffsets(e.scroll,p,s);un(D,this.lastOffsets)||(this.scrollVersion+=1,this.lastOffsets.length!==D.length&&(this.lastOffsets=new Float32Array(D.length)),this.lastOffsets.set(D));let O=this.lastOffsets;this.list.assignAnchors(v,O),this.list.assignAnchors(e.offscreen.map(_),O);let k=[],A=this.planned;A.clear();let M=null,F=1/0;for(let t of v){let n=this.slots.get(t.id);if(!n)continue;let r=_t(t,this.factsFor(t),this.list.ownerSpan(t.id),C,g,o);if(!(j(r.shows)&&j(r.paint))){if(A.add(t.id),yt(r)&&!Number.isNaN(n.signatureLo)){if(n.seenFrame===e.sequence)continue;M&&M.slot.seenAt<=n.seenAt?F=Math.min(F,n.seenAt):(M&&(F=Math.min(F,M.slot.seenAt)),M={plan:r,slot:n})}else n.seenFrame=e.sequence,n.seenAt=w,k.push(r)}}M&&(M.slot.seenAt+400<=w?(M.slot.seenFrame=e.sequence,M.slot.seenAt=w,k.push(M.plan)):F=M.slot.seenAt);let ee=F===1/0?0:Math.max(50,F+400-w);for(let[e,t]of this.slots)A.has(e)||(Rt(t),n.meter.cancelWaiting(e));k.sort((e,t)=>e.surface.rank-t.surface.rank||e.surface.id-t.surface.id);for(let e=k.length-1;e>=0;--e){let{surface:t,ink:n}=k[e];t.unshown&&!k.some((r,i)=>i>e&&r.surface.rank>t.rank&&P(n,r.paint))&&k.splice(e,1)}for(let e of k){let{material:t,shapes:n}=e.facts;K.begin(),Qt(K,e.surface,n.lo,n.hi,t.lo,t.hi),K.exact(this.list.ownerVersion(e.surface.id)),this.hashOwnerScroll(e.surface.id),K.finish(),e.selfLo=K.lo,e.selfHi=K.hi}let L=this.byId;L.clear();for(let e of v)L.set(e.id,e);let R=[];k.forEach((e,t)=>{let n=0;for(let r=0;r<t;r+=1){let t=k[r];t&&!yt(t)&&(t.surface.rank>=e.surface.rank||t.level<n||bt(t.surface,e.surface,L)||(P(t.ink,e.paint)?n=t.level+1:P(e.ink,t.paint)&&(n=t.level)))}e.level=n,(R[n]??=[]).push(e)});let ne=R.map(()=>[]);for(let e=R.length-1;e>=0;--e){let t=ne[e+1]??[];for(let n of R[e]??[])t=te(t,N(n.paint,C));ne[e]=t}let z=[];for(let e=0;e<R.length;e+=1){let t=z[e-1];if(!t){let e=this.list.pageScroll(O);K.begin(),K.exact(this.list.pageVersion),K.text(e),K.exact(x),K.exact(S);for(let e of y)K.exact(e);K.finish(),z.push({key:\`page\`,signature:\`\${this.list.pageVersion}:\${e}:\${x}x\${S}:\${y.join()}\`,lo:K.lo,hi:K.hi,layer:this.page});continue}let n=(R[e-1]??[]).filter(e=>!yt(e)),r=ne[e]??[];if(!n.some(e=>r.some(t=>P(e.ink,t)))){z.push(t);continue}let i=this.layers[e]??={target:null,signature:\`\`,valid:[],usedAt:0,paintedAt:-1/0};i.wantedAt=w,i.wantedIn=this.frameIndex,K.begin(),K.pair(t.lo,t.hi);for(let e of n)Gt(e.ink,i.valid,r)&&K.pair(e.selfLo,e.selfHi);K.finish(),z.push({key:\`layer\${e}\`,signature:\`\${K.lo}:\${K.hi}\`,lo:K.lo,hi:K.hi,layer:i})}let B=[l+p<0,u+s<0,d+p>m,f+s>h];for(let e of k){let t=e.surface.screen,n=e.surface.still??!1,r=this.list.pageStamp(e.paint,O,n);K.begin();let i=this.list.pageMovers(e.paint,C,O);K.exact(i.flat.length);for(let e of i.flat)K.exact(e);for(let e of i.scrollers)K.exact(this.list.scrollerId(e)),K.exact(J(((O[e*4]??0)-t.x)*b)),K.exact(J(((O[e*4+1]??0)-t.y)*b));K.exact(J(t.x*b)&on-1),K.exact(J(t.y*b)&on-1);let{lo:a,hi:o}=K,{reach:s}=e;K.exact(s[0]<y[0]?J((y[0]-t.x)*b):NaN),K.exact(s[1]<y[1]?J((y[1]-t.y)*b):NaN),K.exact(s[2]>y[2]?J((y[2]-t.x)*b):NaN),K.exact(s[3]>y[3]?J((y[3]-t.y)*b):NaN),K.exact(x/m),K.exact(S/h),K.exact(t.width),K.exact(t.height),K.finish();let c=K.lo,l=K.hi;if(Nt(e)){K.begin(),K.pair(a,o),B[0]||K.exact(s[0]<y[0]?J((y[0]-t.x)*b):NaN),B[1]||K.exact(s[1]<y[1]?J((y[1]-t.y)*b):NaN),B[2]||K.exact(s[2]>y[2]?J((y[2]-t.x)*b):NaN),B[3]||K.exact(s[3]>y[3]?J((y[3]-t.y)*b):NaN),K.exact(x/m),K.exact(S/h),K.exact(t.width),K.exact(t.height),K.finish(),e.awayLo=K.lo,e.awayHi=K.hi;let n=e.spread??0;e.away=[B[0]?n:-1/0,B[1]?n:-1/0,m-(B[2]?n:-1/0),h-(B[3]?n:-1/0)]}if(this.onPage&&e.sigma>0){K.begin(),K.exact(r),K.pair(c,l),this.hashOwn(e);for(let n of k){if(n===e)break;xt(n,e)&&(K.exact(this.list.ownerVersion(n.surface.id)),this.hashOwnerScroll(n.surface.id),K.exact(n.surface.opacity),n.set.shapes.length||(K.exact(J((n.surface.screen.x-t.x)*b)),K.exact(J((n.surface.screen.y-t.y)*b))))}K.finish(),e.stillLo=K.lo,e.stillHi=K.hi}e.pageLo=c,e.pageHi=l,K.begin(),this.hashOwn(e),K.finish(),e.ownLo=K.lo,e.ownHi=K.hi,e.unders=k.slice(0,k.indexOf(e)).filter(t=>xt(t,e)),K.begin(),K.pair(c,l),K.exact(r),this.hashThrough(e,e.unders,e.paint,n,b,O),K.finish(),e.backdropLo=K.lo,e.backdropHi=K.hi,K.begin(),K.pair(e.backdropLo,e.backdropHi),this.hashOwn(e),K.finish(),e.lo=K.lo,e.hi=K.hi}for(let e of k){if(!Nt(e))continue;K.begin(),K.pair(e.awayLo,e.awayHi);let t=e.surface.still??!1;K.flag(t);let{material:n,shapes:r}=e.facts;$t(K,e.surface,r.lo,r.hi,n.lo,n.hi),K.exact(o),K.finish(),e.calmLo=K.lo,e.calmHi=K.hi,e.stamp=this.list.pageStamp(e.paint,O,t);let i=/* @__PURE__ */ new Map;for(let n of e.unders)P(e.paint,n.ink)&&(K.begin(),K.exact(n.surface.rank),this.hashThrough(e,[n],e.paint,t,b,O),K.finish(),i.set(n.surface.id,{lo:K.lo,hi:K.hi,box:Pt(e,I(n.ink,(e.spread??0)+1))}));e.below=i;let a=this.slots.get(e.surface.id);a&&(a.right=N(a.right,It(e,B,C)))}let V=[],re=k.filter(e=>{let t=this.slots.get(e.surface.id);return!t||e.surface.unshown?!1:j(e.footprint)?(Rt(t),!1):t.signatureLo===e.lo&&t.signatureHi===e.hi||e.surface.rides&&!Number.isNaN(t.signatureLo)?!1:!this.onPage||yt(e)||e.sigma<=0||t.stillLo!==e.stillLo||t.stillHi!==e.stillHi||wt(e,k,t.under)>.05?!0:(V.push({plan:e,slot:t}),!1)});if(V.length){V.sort((e,t)=>e.slot.drawnAt-t.slot.drawnAt);let e=e=>e.drawnAt+400-w;e(V[0].slot)<=0&&re.push(V.shift().plan),V[0]&&(t.held=Math.max(1,e(V[0].slot)))}ee&&(t.held=t.held?Math.min(t.held,ee):ee);let ie=this.regions;ie.clear();let H=[];for(let e of re){let t=this.slots.get(e.surface.id);if(!t)continue;let n=Nt(e)?this.blurRegion(e,t,g,B,C,O):this.changedRegion(e,t);j(n)?(t.signatureLo=e.lo,t.signatureHi=e.hi):(H.push(e),ie.set(e,n))}let ae=this.castsDue(k);t.surfaces=H.length,e.trace&&(t.redrawn=H.map(e=>e.surface.id));let oe=n.meter.lostFor(),se=()=>{let e=n.meter.lostFor();e&&(t.held=t.held?Math.min(t.held,e):e)};if(!H.length&&!ae.length&&!(oe&&n.meter.ready()))return se(),this.sweep(n),t;let ce=k.filter(e=>e.surface.meterBackdrop===!1||e.surface.unshown?(n.meter.cancelWaiting(e.surface.id),!1):!ie.has(e)&&n.meter.awaits(e.surface.id));if(ce.length&&!n.meter.ready()){for(let e of ce)n.meter.lose(e.surface.id);ce.length=0,se()}let le=R.map(()=>[]),ue=this.frostNeed;ue.clear();let de=(e,t,n)=>{if(n<=0||!e.set.shapes.length)return;let r=an(t,n,e.gamma),i=ue.get(r),a=e.part?.read??e.read;i?i.push(a):ue.set(r,[a])},fe=this.active;fe.clear();for(let e of H)fe.add(e);for(let e of ce)fe.add(e);for(let e=R.length-1;e>=0;--e){let t=le[e+1]??[],r=t;for(let i of R[e]??[]){let a=!yt(i)&&Gt(i.ink,[],t);if(!a&&!fe.has(i))continue;Nt(i)&&!n.meter.awaits(i.surface.id)&&(i.part=Lt(i,ie.get(i),a?t:[],C)),r=te(r,i.part?.paint??i.paint);let o=z[e];if(!o)continue;de(i,o,i.sigma);let s=i.facts.material.lowSigma;s!==i.sigma&&de(i,o,s);let c=i.facts.material.reflectionSigma;c!==i.sigma&&c!==s&&de(i,o,c)}le[e]=r}for(let e of H)e.set.shapes.length&&n.glass.prepare(e.set,!1,(e.facts.material.material.progressiveBlur??0)>0);n.painter.sync(this.list,this.atlas,this.list.clipVersion),n.painter.setFrame(O,this.scrollVersion,()=>this.ownerTable(v,O));let pe=H.length||ae.length?this.place(H,ie,ae):/* @__PURE__ */ new Map,U=new fn(this.canvas.width,this.canvas.height),me=this.frosts;me.clear();let he=(e,r,i=e.sigma)=>{if(i<=0||!e.set.shapes.length)return null;let a=an(r,i,e.gamma),o=me.get(a);if(!o){let s=performance.now(),c=r.layer.target;if(!c)return null;o=n.frost.ensure(r.key,{target:c,signature:r.signature,valid:r.layer.valid},i,e.gamma,ue.get(a)??[e.read],E),me.set(a,o),t.frost+=performance.now()-s}return o},W=(e,r)=>{let i=cn(e),a=r.layer.target;if(!i.length||!a)return[];let o=performance.now(),s={target:a,signature:r.signature,valid:r.layer.valid},c=n.frost.ensureTogether(e.surface.id,r.key,s,e.gamma,i,E);return t.frost+=performance.now()-o,c},G=[],ge=this.jobs;ge.length=0,this.textureOrder.clear();for(let e of ae){let{cast:t,width:n,height:r}=e;if(e.spot=pe.get(e)??U.place(n,r),!e.spot)continue;let[i,a]=e.spot,o={width:n,height:r,canvasWidth:n,canvasHeight:r};G.push({slot:t,x:i,y:a,dx:0,dy:0,...o})}let _e=-1;for(let e of fe)_e=Math.max(_e,e.level);for(let e=0;e<=_e;e+=1){let r=z[e],i=R[e];if(r&&i){T=performance.now(),e===0?this.ensurePage(n,r,le[0]??[],b,C,y):r.key!==z[e-1]?.key&&this.ensureLayer(n,r,z[e-1],R[e-1]??[],le[e]??[],b,C,E,he,W),r.layer.usedAt=this.frameIndex,t.underlay+=performance.now()-T;for(let e of i){let i=ie.get(e),a=this.slots.get(e.surface.id);if(!i||!a)continue;let o=r.layer.target;if(!o)continue;let s=i[2]-i[0],c=i[3]-i[1];(s!==e.width||c!==e.height)&&(t.partial+=1),t.pixels+=s*c;let l=he(e,r),u=he(e,r,e.facts.material.lowSigma);T=performance.now();let d=pe.get(e)??U.place(s,c);if(d||=(this.drawJobs(n,ge,ae.splice(0),E),ge.length=0,t.copy+=this.take(G),G=[],this.shows?.(),U.reset(),U.place(s,c)),!d)continue;let f=this.labelsFor(n,e,a,b),p=[d[0]-i[0],d[1]-i[1]],m={plan:e,x:p[0],y:p[1],region:i,backdrop:o,frost:l,lowFrost:u,progressive:W(e,r),reflectionFrost:he(e,r,e.facts.material.reflectionSigma),labels:f,backdropKey:this.textureKey(o.texture),frostKey:l?this.textureKey(l.texture):-1};if(a.signatureLo=e.lo,a.signatureHi=e.hi,a.stillLo=e.stillLo,a.stillHi=e.stillHi,a.drawnAt=w,this.onPage&&e.sigma>0){a.under.clear();for(let t of k)xt(t,e)&&a.under.set(t.surface.id,Ct(e,t))}ge.push(m),G.push({slot:a,x:d[0],y:d[1],width:s,height:c,dx:i[0],dy:i[1],canvasWidth:e.width,canvasHeight:e.height}),t.glass+=performance.now()-T}}}this.drawJobs(n,ge,ae,E);for(let e of ce){let t=z[e.level]?.layer.target;t&&this.measure(n,e,t,E)}return fe.clear(),c(r).unclip(),t.copy+=this.take(G),n.meter.flush(),c(r).unclip(),n.backlog.add(performance.now()),this.sweep(n),t}reset(){let e=this.gl;this.discard();for(let t of this.slots.values())b(e,t.labels);this.slots.clear(),this.kept.clear(),this.facts.clear(),b(e,this.page.target),b(e,this.line?.row),b(e,this.line?.column),this.line=null;for(let t of this.layers)b(e,t?.target);this.page={target:null,signature:\`\`,valid:[],usedAt:0,paintedAt:-1/0},this.layers=[],this.sceneWidth=0,this.sceneHeight=0,this.scrollVersion=0,this.lastOffsets=/* @__PURE__ */ new Float32Array,this.frameIndex=0,this.compactedAt=-1/0,this.recentCount=0,this.recentNext=0,this.list.reset(),this.atlas.reset(),l(e),this.gpu&&(this.gpu.painter.reset(),this.gpu.frost.reset(),this.gpu.meter.reset(),this.gpu.backlog.clear())}dispose(){let e=this.gl;if(this.discard(),this.gpu&&(this.gpu.painter.dispose(),this.gpu.frost.dispose(),this.gpu.glass.dispose(),this.gpu.meter.dispose(),this.gpu.backlog.clear()),this.starting){let{item:t,frost:n,glass:r,measure:i}=this.starting;for(let a of[t,n.down,n.blur,r,i])g(e,a);this.starting=null}b(e,this.page.target),b(e,this.line?.row),b(e,this.line?.column),this.line=null;for(let t of this.layers)b(e,t?.target);for(let t of this.slots.values())b(e,t.labels);this.atlas.dispose(),this.slots.clear(),e.getExtension(\`WEBGL_lose_context\`)?.loseContext()}resizeScene(e,t){this.forgetMeasurements(this.gpu),b(this.gl,this.page.target),b(this.gl,this.line?.row),b(this.gl,this.line?.column),this.line=null;for(let e of this.layers)b(this.gl,e?.target);this.page={target:null,signature:\`\`,valid:[],usedAt:0,paintedAt:-1/0},this.layers=[],this.sceneWidth=e,this.sceneHeight=t}factsFor(e){let t=this.facts.get(e.id);if(t&&t.material.material===e.material&&t.shapes.shapes===e.shapes)return t;let n=t&&t.material.material===e.material?t.material:Et(e.material),r=t&&t.shapes.shapes===e.shapes?t.shapes:Ot(e),i=t!==void 0&&t.shapes===r&&t.material.shadowReach===n.shadowReach,a={material:n,shapes:r,draw:i?t.draw:Vt(r.set,n.shadowReach),boxes:i?t.boxes:Bt(r.set,n.shadowReach)};return this.facts.set(e.id,a),a}textureKey(e){let t=this.textureOrder.get(e);return t===void 0&&(t=this.textureOrder.size,this.textureOrder.set(e,t)),t}ownerTable(e,t){let n=this.list.ownerSlots(),r=Math.max(1,n.size)*8;this.ownerBuf.length===r?this.ownerBuf.fill(0):this.ownerBuf=new Float32Array(r);let i=this.ownerBuf,a=this.ownerById;a.clear();for(let t of e)a.set(t.id,t);for(let[e,r]of n){if(e===0)continue;let n=a.get(e),o=this.list.ownerBaseScroller(e),s=r*8;if(n){let[e,t]=pe(n);i[s]=n.screen.x,i[s+1]=n.screen.y,i[s+2]=e,i[s+3]=t}else i[s+2]=1,i[s+3]=1;i[s+4]=t[o*4]??0,i[s+5]=t[o*4+1]??0}return a.clear(),i}hashThrough(e,t,n,r,i,a){let{screen:o}=e.surface;for(let s of t){if(!P(n,s.ink))continue;K.pair(s.ownLo,s.ownHi),K.exact(J((s.surface.screen.x-o.x)*i)),K.exact(J((s.surface.screen.y-o.y)*i));let t=N(n,St(s));if(j(t))continue;let c=s.spread===void 0?s.paint:N(I(t,s.spread),s.paint),l=r||(s.surface.still??!1);K.exact(this.list.pageStamp(c,a,l)),r||(F(s.away,t)?K.pair(s.awayLo,s.awayHi):K.pair(s.pageLo,s.pageHi),this.hashThrough(e,s.unders,c,l,i,a))}}changedRegion(e,t){let n=e.surface,r=e.set,{material:i,boxes:a}=e.facts,o=e.facts.shapes.hashes,s=[0,0,e.width,e.height],c=r.shapes.length;if(c===0&&!t.shown)return A;K.begin(),K.exact(e.width),K.exact(e.height),K.exact(e.dpr),K.exact(n.bleed.length);for(let e of n.bleed)K.exact(e);K.exact(n.size.width),K.exact(n.size.height),n.cast&&r.lensEnd===r.bodyEnd?(K.text(e.surface.material.kind),K.text(e.surface.material.appearance)):K.pair(i.wholeLo,i.wholeHi),K.flag(n.cast!==void 0),K.flag(n.labelsInGlass),n.labelsInGlass&&(K.exact(this.list.ownerVersion(n.id)),this.hashOwnerScroll(n.id)),K.exact(r.bodyEnd),K.exact(r.lensEnd),K.exact(c),K.finish();let l=K.lo,u=K.hi;K.begin(),K.pair(e.backdropLo,e.backdropHi),K.pair(i.lo,i.hi),K.finish();let d=K.lo,f=K.hi,p=t.shown;if(t.shown={wholeLo:l,wholeHi:u,insideLo:d,insideHi:f,shapes:o,boxes:a},!p||p.wholeLo!==l||p.wholeHi!==u)return s;let m=p.insideLo!==d||p.insideHi!==f?e.facts.shapes.inside:A;if(p.shapes!==o||p.boxes!==a)for(let e=0;e<c;e+=1)(o[e*2]!==p.shapes[e*2]||o[e*2+1]!==p.shapes[e*2+1])&&(m=M(m,M(a[e]??A,p.boxes[e]??A)));if(j(m))return A;for(let e=!0;e;){e=!1;for(let t=r.bodyEnd;t<r.lensEnd;t+=1){let n=a[t];n&&!F(m,n)&&P(m,n)&&(m=M(m,n),e=!0)}}let[h,,,g]=n.bleed,_=jt(e,I([m[0]+g,m[1]+h,m[2]+g,m[3]+h],Math.max(...e.sampleStep)));return Ut(_)>.7*Ut(s)?s:_}blurRegion(e,t,n,r,i,a){let o=It(e,r,i),s=M(Ft(e,n,0),o),c=Ft(e,n,256),l=ie(t.right,s,c),{stamp:u,below:d,shown:f}=t;if(t.right=o,t.stamp=e.stamp,t.below=e.below,f&&t.calmLo===e.calmLo&&t.calmHi===e.calmHi){let n=A;if(u!==e.stamp&&(n=this.list.pageDamage(e.paint,a,e.surface.still??!1,u),n&&=Pt(e,I(n,e.spread??0))),n){for(let[t,r]of e.below){let e=d.get(t);(e?.lo!==r.lo||e.hi!==r.hi)&&(n=M(M(n,r.box),e?.box??A))}for(let[t,r]of d)e.below.has(t)||(n=M(n,r.box));return t.shown={...f,insideLo:NaN,insideHi:NaN},M(L(N(n,c),1,e.width,e.height),l)}}t.calmLo=e.calmLo,t.calmHi=e.calmHi;let p=this.changedRegion(e,t),m=t.shown;return!f||!m||f.wholeLo!==m.wholeLo||f.wholeHi!==m.wholeHi?p:M(N(p,c),l)}marginFor(e,t){if(t)return 64;let n=this.frameIndex-e.paintedAt<=2;return e.paintedAt=this.frameIndex,n?0:64}ensurePage(e,t,n,r,i,a){let o=t.layer,s=o.signature===t.signature&&o.target!==null,l=s?n.filter(e=>!z(o.valid,e)):n;if(!l.length)return;let u=this.marginFor(o,s),d=this.gl;o.target??=y(d,this.sceneWidth,this.sceneHeight);let f=[],[p,m,h,g]=this.list.backdrop;for(let t of l){let n=L(N(I(t,u),i),r,this.sceneWidth,this.sceneHeight);if(j(n))continue;let s=c(d);s.framebuffer(o.target.framebuffer),s.viewport(0,0,this.sceneWidth,this.sceneHeight),s.scissor(n[0],n[1],n[2]-n[0],n[3]-n[1]),s.clear(p*g,m*g,h*g,g),e.painter.paint(0,o.target,{space:0,localOrigin:[0,0],scale:r,region:n},this.atlas),this.repeatPast(o.target,n,L(a,r,this.sceneWidth,this.sceneHeight)),f.push(ln(n,r))}o.valid=B(s?o.valid:[],f),o.signature=t.signature}repeatPast(e,t,n){let r=this.gl,[i,a,o,s]=t,l=[];if(a<n[1]&&s>n[1]&&l.push([[i,n[1],o,n[1]+1],[i,a,o,n[1]]]),s>n[3]&&a<n[3]&&l.push([[i,n[3]-1,o,n[3]],[i,n[3],o,s]]),i<n[0]&&o>n[0]&&l.push([[n[0],a,n[0]+1,s],[i,a,n[0],s]]),o>n[2]&&i<n[2]&&l.push([[n[2]-1,a,n[2],s],[n[2],a,o,s]]),!l.length)return;let u=this.line??={row:y(r,this.sceneWidth,1),column:y(r,1,this.sceneHeight)},d=c(r),f=(e,t,n,i)=>{d.unclip(),d.framebuffer(n.framebuffer),d.readFrom(e.framebuffer),r.blitFramebuffer(...t,...i,r.COLOR_BUFFER_BIT,r.NEAREST)};for(let[t,n]of l){let r=t[3]-t[1]===1,i=r?u.row:u.column,a=r?[t[0],0,t[2],1]:[0,t[1],1,t[3]];f(e,t,i,a),f(i,a,e,n)}}ensureLayer(e,t,n,r,i,a,o,s,l,u){let d=t.layer,f=n?.layer.target;if(!n||!f)return;let p=d.signature===t.signature&&d.target!==null,m=p?i.filter(e=>!z(d.valid,e)):i;if(!m.length)return;let h=this.marginFor(d,p),g=this.gl,_=d.target??=y(g,this.sceneWidth,this.sceneHeight),v=[],b=[];for(let e of m){let t=N(N(I(e,h),ne(n.layer.valid,e)),o),r=L(t,a,this.sceneWidth,this.sceneHeight);j(r)||b.push({region:t,pixels:r})}let x=[];for(let t of r){if(yt(t)||!b.some(({region:e})=>P(t.ink,e)))continue;let r=this.slots.get(t.surface.id);x.push({plan:t,labels:r?this.labelsFor(e,t,r,a):null,frost:l(t,n),lowFrost:l(t,n,t.facts.material.lowSigma),progressive:u(t,n),reflectionFrost:l(t,n,t.facts.material.reflectionSigma)})}for(let{region:t,pixels:n}of b){let r=c(g);r.unclip(),r.framebuffer(_.framebuffer),r.readFrom(f.framebuffer),g.blitFramebuffer(n[0],n[1],n[2],n[3],n[0],n[1],n[2],n[3],g.COLOR_BUFFER_BIT,g.NEAREST);let i=!0;for(let e=0;e<x.length&&i;e+=1){let n=x[e].plan.ink;if(P(n,t))for(let r=e+1;r<x.length;r+=1){let e=x[r].plan.ink;if(P(e,t)&&P(n,e)){i=!1;break}}}if(i){let r=[];for(let{plan:n,labels:i,frost:o,lowFrost:c,reflectionFrost:l,progressive:u}of x){if(!P(n.ink,t))continue;let d=n.surface,[p,m]=n.scale;e.glass.draw({surface:d,set:n.set,framebuffer:_.framebuffer,targetWidth:this.sceneWidth,targetHeight:this.sceneHeight,scissor:L(N(n.ink,t),a,this.sceneWidth,this.sceneHeight),fragToLocal:[1/(a*p),1/(a*m),-d.screen.x/p,-d.screen.y/m],pixel:1/(a*Math.min(p,m)),backdrop:f.texture,viewport:s,frost:o,lowFrost:c,progressive:u,reflectionFrost:l,labels:i,blend:!0,opacity:d.opacity}),!(d.labelsInGlass&&i)&&e.painter.hasItems(d.id)&&r.push(d.id)}r.length&&e.painter.paintMany(r,_,{space:0,localOrigin:[0,0],scale:a,region:n},this.atlas)}else for(let{plan:r,labels:i,frost:o,lowFrost:c,reflectionFrost:l,progressive:u}of x){if(!P(r.ink,t))continue;let d=r.surface,[p,m]=r.scale;e.glass.draw({surface:d,set:r.set,framebuffer:_.framebuffer,targetWidth:this.sceneWidth,targetHeight:this.sceneHeight,scissor:L(N(r.ink,t),a,this.sceneWidth,this.sceneHeight),fragToLocal:[1/(a*p),1/(a*m),-d.screen.x/p,-d.screen.y/m],pixel:1/(a*Math.min(p,m)),backdrop:f.texture,viewport:s,frost:o,lowFrost:c,progressive:u,reflectionFrost:l,labels:i,blend:!0,opacity:d.opacity}),!(d.labelsInGlass&&i)&&e.painter.hasItems(d.id)&&e.painter.paint(d.id,_,{space:0,localOrigin:[0,0],scale:a,region:n},this.atlas)}v.push(ln(n,a))}d.valid=B(p?d.valid:[],v),d.signature=t.signature}labelsFor(e,t,n,r){let i=t.surface;if(!i.labelsInGlass||!t.set.shapes.length||!e.painter.hasItems(i.id))return null;let a=this.gl,o=t.set.shapes[0]?.selectionColor&&t.dpr<=2&&Math.max(t.width,t.height)*2<=this.maxTexture,s=t.dpr*(o?2:1),l=o?1:i.bleed[0],u=o?1:i.bleed[3],d=o?Math.ceil((i.size.width+2)*s):t.width,f=o?Math.ceil((i.size.height+2)*s):t.height;n.labels&&n.labels.width===d&&n.labels.height===f||(b(a,n.labels),n.labels=y(a,d,f),n.labelSignature=\`\`),K.begin(),this.hashOwnerScroll(i.id),K.finish();let p=\`\${this.list.ownerVersion(i.id)}:\${K.lo}:\${K.hi}:\${i.bleed.join(\`,\`)}:\${s}:\${r}\`;if(n.labelSignature!==p){let t=c(a);t.framebuffer(n.labels.framebuffer),t.unclip(),t.clear(0,0,0,0),e.painter.paint(i.id,n.labels,{space:1,localOrigin:[u,l],scale:s,region:[0,0,d,f]},this.atlas),n.labelSignature=p}return{texture:n.labels.texture,map:[s/d,s/f,u*s/d,l*s/f]}}drawJobs(e,t,n,r){if(!t.length&&!n.length)return;let i=c(this.gl);i.framebuffer(null),i.viewport(0,0,this.canvas.width,this.canvas.height),i.unclip(),i.clear(0,0,0,0);let a=this.sortedJobs;a.length=0;for(let e of t)a.push(e);a.sort(Wt);for(let t of a)this.drawPlaceholder(e,t,r);a.length=0;for(let t of n)this.drawCast(e,t,r);for(let{plan:n,backdrop:i}of t)this.measure(e,n,i,r)}measure(e,t,n,r){if(t.surface.meterBackdrop===!1)return;let i=Ht(t);j(i)||e.meter.measure(t.surface.id,n.texture,i,r)}forgetMeasurements(e){if(e)for(let t of e.meter.forget()){let e=this.slots.get(t);e&&Rt(e)}}hashOwn({surface:e,facts:t,dpr:n}){let{material:r,shapes:i}=t;$t(K,e,i.lo,i.hi,r.lo,r.hi),e.meterBackdrop===!1&&K.flag(!1),K.exact(this.list.ownerVersion(e.id)),this.hashOwnerScroll(e.id),K.exact(n)}hashOwnerScroll(e){let t=this.list.ownerScrollers(e);if(!t.length)return;let n=this.lastOffsets,r=this.list.ownerBaseScroller(e);for(let e of t)K.exact(this.list.scrollerId(e)),K.exact(Math.fround((n[e*4]??0)-(n[r*4]??0))),K.exact(Math.fround((n[e*4+1]??0)-(n[r*4+1]??0)))}drawPlaceholder(e,{plan:t,x:n,y:r,region:i,backdrop:a,frost:o,lowFrost:s,reflectionFrost:c,progressive:l,labels:u},d){let f=t.surface,[p,m]=t.sampleStep,[h,g,_,v]=f.bleed,y=this.canvas.height;if(t.set.shapes.length===0)return;let b=N(t.facts.draw,[-v,-h,f.size.width+g,f.size.height+_]),x=N(jt(t,[b[0]+v,b[1]+h,b[2]+v,b[3]+h]),i);j(x)||e.glass.draw({surface:f,set:t.set,framebuffer:null,targetWidth:this.canvas.width,targetHeight:y,scissor:[n+x[0],y-r-x[3],n+x[2],y-r-x[1]],fragToLocal:[p,-m,-n*p-v,(y-r)*m-h],pixel:Math.max(p,m),backdrop:a.texture,viewport:d,frost:o,lowFrost:s,progressive:l,reflectionFrost:c,labels:u,blend:!1,opacity:1,cast:f.cast!==void 0})}castsDue(e){let t=[];for(let n of e){let{cast:e,size:r,material:i}=n.surface,a=this.slots.get(n.surface.id)?.cast;if(!a||!e)continue;let{shadow:o}=i,{bodyEnd:s}=n.set;K.begin(),K.numbers(e),K.exact(r.width),K.exact(r.height),K.exact(n.dpr),K.exact(s);for(let e=0;e<s*2;e+=1)K.exact(n.facts.shapes.hashes[e]);if(K.flag(o!==null),o&&(K.exact(o.x),K.exact(o.y),K.exact(o.blur),K.exact(o.spread),K.exact(o.color[3])),K.finish(),a.lo===K.lo&&a.hi===K.hi)continue;a.lo=K.lo,a.hi=K.hi;let c=Math.max(1/n.dpr,(o?.blur??0)/2/4),[l,u,d,f]=e,p=Math.max(1,Math.ceil((r.width+f+u)/c)),m=Math.max(1,Math.ceil((r.height+l+d)/c));t.push({cast:a,plan:n,width:p,height:m,spot:null})}return t}drawCast(e,{plan:t,width:n,height:r,spot:i},a){let{surface:o,set:s}=t;if(!i||!o.cast||!o.material.shadow||!s.bodyEnd)return;let[c,l]=i,[u,d,f,p]=o.cast,m=(o.size.width+p+d)/n,h=(o.size.height+u+f)/r,g=this.canvas.height-l;e.glass.drawCast({surface:o,set:{...s,shapes:s.shapes.slice(0,s.bodyEnd),lensEnd:s.bodyEnd},framebuffer:null,targetWidth:this.canvas.width,targetHeight:this.canvas.height,scissor:[c,g-r,c+n,g],fragToLocal:[m,-h,-c*m-p,g*h-u],pixel:Math.max(m,h),backdrop:e.glass.empty,viewport:a,frost:null,labels:null,blend:!1,opacity:1})}take(e){if(!e.length)return 0;let t=performance.now();return this.drawn.push({bitmap:this.picture(),copies:e}),performance.now()-t}copy(e,t){let{slot:n,x:r,y:i,width:a,height:o,dx:s,dy:c,canvasWidth:l,canvasHeight:u}=t,{canvas:d,context:f}=n;d&&f&&((d.width!==l||d.height!==u)&&(d.width=l,d.height=u,n.compositeOp=\`source-over\`),a===l&&o===u?n.compositeOp!==\`copy\`&&(f.globalCompositeOperation=\`copy\`,n.compositeOp=\`copy\`):(n.compositeOp!==\`source-over\`&&(f.globalCompositeOperation=\`source-over\`,n.compositeOp=\`source-over\`),f.clearRect(s,c,a,o)),f.drawImage(e,r,i,a,o,s,c,a,o))}shows;settle(e=performance.now(),t=!1){for(let n of this.layers)!n?.target||e-(n.wantedAt??0)<1e3||t&&n.wantedIn===this.frameIndex-1||(this.forgetMeasurements(this.gpu),b(this.gl,n.target),n.target=null,n.signature=\`\`,n.valid=[])}mostArea=1/0;highest(e){return Math.min(this.maxCanvas,Math.max(128,Math.floor(this.mostArea/e/128)*128))}resize(e,t){this.canvas.width!==e&&(this.canvas.width=e),this.canvas.height!==t&&(this.canvas.height=t);let{drawingBufferWidth:n,drawingBufferHeight:r}=this.gl;n>=e&&r>=t||(this.mostArea=Math.min(this.mostArea,n*r),this.canvas.height=Math.min(t,this.highest(e)))}place(e,t,n){let r=this.spots;r.clear();let i=[];for(let n of e){let e=t.get(n)??[0,0,n.width,n.height];i.push({what:n,w:e[2]-e[0],h:e[3]-e[1]})}for(let e of n)i.push({what:e,w:e.width,h:e.height});let a=i.reduce((e,{w:t,h:n})=>e+t*n,0),o=i.reduce((e,{w:t})=>Math.max(e,t),0);i.sort((e,t)=>t.h-e.h||t.w-e.w);let s=(e,t)=>{r.clear();let n=new fn(e,t);for(let{what:e,w:t,h:a}of i){let i=n.place(t,a);if(!i)return!1;r.set(e,i)}return!0},c=Math.max(1.5*this.sceneWidth*this.sceneHeight,o*(i[0]?.h??0)),l=Math.sqrt(Math.min(a,c/1.5625)),u=0,d=0,f=0;for(let e of[1.6,1,1.25]){let t=Math.min(this.maxCanvas,Math.max(dn(o,128),Math.floor(this.mostArea/Math.max(1,i[0]?.h??1)/128)*128),dn(Math.max(o,l*e,128),128)),n=new fn(t,this.maxCanvas);for(let{w:e,h:t}of i)n.place(e,t);let r=Math.min(this.highest(t),dn(Math.max(Math.min(n.used,Math.max(c/t,i[0]?.h??0)),128),128));u&&t*r>=u*d||(u=t,d=r,f=n.used)}this.recentWidths[this.recentNext]=u,this.recentHeights[this.recentNext]=d,this.recentNext=(this.recentNext+1)%60,this.recentCount=Math.min(this.recentCount+1,60);let p=0,m=0,h=this.canvas.width*this.canvas.height,g=!1,_=1.3;for(let e=1;e<=this.recentCount;e+=1){let t=(this.recentNext+60-e)%60,n=this.recentWidths[t]??0,r=this.recentHeights[t]??0;if(n*r>p*m&&([p,m]=[n,r]),this.onPage&&e===12&&h>_*p*m){this.recentCount=e,g=!0;break}}if(g||=this.recentCount>=60&&h>_*p*m,!g&&s(this.canvas.width,this.canvas.height))return r;if(!g&&f>d&&this.canvas.width>=u&&this.canvas.height>=d)return r.clear(),r;let v=Math.max(u,p),y=Math.min(this.highest(v),Math.max(d,Math.min(m,dn(c/v,128))));return this.resize(v,y),s(this.canvas.width,this.canvas.height)||r.clear(),r}sweep(e){e.frost.sweep();for(let t=0;t<this.layers.length;t+=1){let n=this.layers[t];n?.target&&this.frameIndex-n.usedAt>120&&(this.forgetMeasurements(e),b(this.gl,n.target),n.target=null,n.signature=\`\`,n.valid=[])}}};function ht(e){return{item:pt.begin(e),frost:we.begin(e),glass:it.begin(e),measure:ct.begin(e)}}function gt(e,t){let{item:n,frost:r,glass:i,measure:a}=t,o=null,s=null,c=null;try{o=new pt(e,n),s=new we(e,r),c=new it(e,i);let t=new ct(e,a);return{painter:o,frost:s,glass:c,meter:t,backlog:new O(e)}}catch(t){throw o?o.dispose():g(e,n),s?s.dispose():(g(e,r.down),g(e,r.blur)),c?c.dispose():g(e,i),g(e,a),t}}function _t(e,t,n,r,i,a){let o=pe(e),s=(vt(t.material.material)||!!e.unshown)&&t.shapes.set.lensEnd===1&&t.shapes.set.shapes.length===1,c=Tt(e,o,s?t.shapes.inside:t.shapes.read),l=N(c,r),{sigma:u,gamma:d,frostReach:f}=t.material,p=f>0?N(I(l,f),r):l,m=f>0?I(c,f):c,[h,g,_,v]=e.bleed,y=([t,n,r,a],s=i)=>N(Tt(e,o,[-a,-t,e.size.width+n,e.size.height+r]),s),b=y(e.bleed),x=e.cast?M(b,y(e.cast)):b,S=e.cast?M(y(e.bleed,r),y(e.cast,r)):y(e.bleed,r),C=e.size.width+v+g,w=e.size.height+h+_,T=At(C,a),E=At(w,a);return{ink:n?N(Tt(e,o,M(t.draw,n)),S):S,shows:x,surface:e,facts:t,set:t.shapes.set,scale:o,read:l,paint:p,reach:m,spread:s?f+3:void 0,footprint:b,sigma:u,gamma:d,width:T,height:E,dpr:a,sampleStep:[C>0?C/T:1/a,w>0?w/E:1/a],level:0,selfLo:0,selfHi:0,lo:0,hi:0,ownLo:0,ownHi:0,pageLo:0,pageHi:0,unders:[],calmLo:NaN,calmHi:NaN,stamp:0,below:Mt,awayLo:NaN,awayHi:NaN,away:A,part:null,backdropLo:0,backdropHi:0,stillLo:0,stillHi:0}}let vt=e=>(e.progressiveBlur??0)>0&&!e.pull&&!e.dispersion&&!e.sheen&&!e.shine,yt=e=>e.surface.opacity<=0,bt=(e,t,n)=>{let r=[];for(let t=e;t&&r.length<16;t=t.within===void 0?void 0:n.get(t.within))r.push(t);let i;for(let a=t,o=0;a&&o<16;o+=1){if(a.within===void 0)return!1;let t=r.findIndex(e=>e.within===a.within);if(a===e||r.includes(a))return!1;if(t>=0){if(i=r[t],!i||i===a)return!1;let e=i.screen,n=a.screen;return e.x+e.width<=n.x||n.x+n.width<=e.x||e.y+e.height<=n.y||n.y+n.height<=e.y}a=n.get(a.within)}return!1},xt=(e,t)=>!yt(e)&&e.surface.rank<t.surface.rank&&e.level<t.level&&P(e.ink,t.paint),St=({surface:e,scale:t,facts:n})=>Tt(e,t,n.shapes.inside),Ct=({surface:e},t)=>{let{x:n,y:r}=e.screen,[i,a,o,s]=St(t);return[i-n,a-r,o-n,s-r]};function wt(e,t,n){let r=St(e),i=0,a=0;for(let o of t){if(!xt(o,e))continue;a+=1;let s=n.get(o.surface.id);if(!s)return 1/0;let c=Ct(e,o),l=e.sigma;for(let n of t)n.sigma>l&&xt(o,n)&&xt(n,e)&&F(St(n),r)&&(l=n.sigma);for(let e=0;e<4;e+=1)i=Math.max(i,Math.abs(c[e]-s[e])/l)}return a===n.size?i:1/0}function Tt(e,t,n){return j(n)?A:[e.screen.x+n[0]*t[0],e.screen.y+n[1]*t[1],e.screen.x+n[2]*t[0],e.screen.y+n[3]*t[1]]}function Et(e){q.begin(),nn(q,e),q.finish();let t=q.lo,n=q.hi;q.begin(),q.text(e.kind),q.text(e.appearance),rn(q,e.shadow),q.finish();let r=e.frost>=.5?Math.round(e.frost*2)/2:0,i=(e.frostLow??0)>=.5?Math.min(r,Math.round(e.frostLow*2)/2):0,a=Math.round(o(e)*2)/2,s=e.shadow;return{material:e,lo:t,hi:n,wholeLo:q.lo,wholeHi:q.hi,sigma:r,lowSigma:i,reflectionSigma:a,gamma:$e(e),frostReach:Math.max(Ce(r),Ce(i),Ce(a),Ce(G(e.progressiveBlur).at(-1)??0)),shadowReach:s&&s.color[3]>0?Dt(s)+Math.max(Math.abs(s.x),Math.abs(s.y))+Math.max(0,s.spread):0}}function Dt(e){let t=e.blur/2,n=e=>{let t=e*Math.SQRT1_2,n=1+t*(.278393+t*(.230389+t*(972e-6+t*.078108)));return .5/(n*n*n*n)},r=0;for(;r<3&&e.color[3]*n(r)>.000980392156862745;)r+=.125;return r*t}function Ot(e){let t=He(e),n=t.merge.reduce((e,t)=>Math.max(e,t),0),r=A,i=A,a=[];return t.shapes.forEach((e,o)=>{let s=zt(e.rect);o<t.bodyEnd&&(r=M(r,s)),i=M(i,I(s,n+3)),q.begin(),tn(q,e),q.exact(t.merge[o]??NaN),q.finish(),a.push(q.lo,q.hi)}),q.begin(),en(q,e.shapes),q.finish(),{shapes:e.shapes,set:t,read:Ge(t),body:r,inside:i,lo:q.lo,hi:q.hi,hashes:a}}let kt=(e,t,n)=>{let r=t?.getContext(\`2d\`,{alpha:!0})??null;if(t&&!r)throw Error(\`Cannot present glass without a worker 2D canvas\`);return{surface:e,shadow:n,canvas:t,context:r,compositeOp:\`source-over\`}},At=(e,t)=>Math.min(8192,Math.max(1,Math.ceil(e*t)));function jt(e,t){let[n,r]=e.sampleStep;return L([t[0]/n,t[1]/r,t[2]/n,t[3]/r],1,e.width,e.height)}let Mt=/* @__PURE__ */ new Map,Nt=e=>e.spread!==void 0&&e.sigma<=0&&!e.surface.labelsInGlass;function Pt(e,t){let{screen:n,bleed:r}=e.surface,[i,a]=e.scale,[o,s]=e.sampleStep;return[((t[0]-n.x)/i+r[3])/o,((t[1]-n.y)/a+r[0])/s,((t[2]-n.x)/i+r[3])/o,((t[3]-n.y)/a+r[0])/s]}function Ft(e,t,n){return L(Pt(e,I(t,n)),1,e.width,e.height)}function It(e,t,n){let r=e.spread??0,i=[n[0]+(t[0]?r:0),n[1]+(t[1]?r:0),n[2]-(t[2]?r:0),n[3]-(t[3]?r:0)];if(j(i))return A;let[a,o,s,c]=Pt(e,i);return N([Math.ceil(a),Math.ceil(o),Math.floor(s),Math.floor(c)],[0,0,e.width,e.height])}function Lt(e,t,n,r){let{surface:{screen:i,bleed:a},scale:[o,s],sampleStep:[c,l]}=e,u=t?[i.x+(t[0]*c-a[3])*o,i.y+(t[1]*l-a[0])*s,i.x+(t[2]*c-a[3])*o,i.y+(t[3]*l-a[0])*s]:A;for(let t of n)u=M(u,N(I(t,64),e.ink));let d=N(I(u,3),e.read);return{read:d,paint:N(I(d,e.facts.material.frostReach),r)}}function Rt(e){e.signatureLo=NaN,e.signatureHi=NaN,e.stillLo=NaN,e.stillHi=NaN,e.shown=null,e.calmLo=NaN,e.calmHi=NaN,e.right=A,e.below=Mt,e.cast&&(e.cast.lo=e.cast.hi=NaN)}function zt(e){return ee(e.x,e.y,e.width,e.height)}function Bt(e,n){let r=e.merge.reduce((e,t)=>Math.max(e,t),0);return e.shapes.map((i,a)=>{let o=a<e.bodyEnd?n+3:a<e.lensEnd?t(i)+3:3;return I(zt(i.rect),o+r)})}function Vt(e,n){let r=Math.max(3,n)+Ke(e),i=A;return e.shapes.forEach((n,a)=>{let o=r;a>=e.bodyEnd&&a<e.lensEnd&&(o=Math.max(o,t(n))),i=M(i,I(ee(n.rect.x,n.rect.y,n.rect.width,n.rect.height),o))}),i}function Ht(e){let t=e.facts.shapes.body;if(j(t))return A;let{screen:n}=e.surface,[r,i]=e.scale;return N(e.read,[n.x+t[0]*r,n.y+t[1]*i,n.x+t[2]*r,n.y+t[3]*i])}function Ut(e){return(e[2]-e[0])*(e[3]-e[1])}function Wt(e,t){let n=e.plan.facts.material,r=t.plan.facts.material;return Qe(e.plan.set)-Qe(t.plan.set)||e.backdropKey-t.backdropKey||e.frostKey-t.frostKey||n.lo-r.lo||n.hi-r.hi}function Gt(e,t,n){if(j(e))return!1;for(let n of t)if(P(e,n))return!0;for(let t of n)if(!j(t)&&e[0]<t[2]+64&&t[0]-64<e[2]&&e[1]<t[3]+64&&t[1]-64<e[3])return!0;return!1}let Kt=/* @__PURE__ */ new Float64Array(1),qt=new Uint32Array(Kt.buffer),Jt=0x7ff00001,Yt=0x7ff00002;var Xt=class{lo=0;hi=0;begin(){this.lo=625341585,this.hi=0x9e3779b9}finish(){this.lo=Zt(this.lo),this.hi=Zt(this.hi^0x5bd1e995)}json(e){Number.isFinite(e)?this.number(e):this.token(Jt)}exact(e){e===e?this.number(e):this.token(0x7ff00006)}optional(e){e===void 0?this.token(Yt):e===null?this.token(Jt):this.json(e)}flag(e){this.token(e===void 0?Yt:e?0x7ff00003:0x7ff00004)}text(e){this.exact(e.length);for(let t=0;t<e.length;t+=1)this.word(e.charCodeAt(t))}numbers(e){if(e===void 0)return this.token(Yt);if(e===null)return this.token(Jt);this.exact(e.length);for(let t of e)typeof t==\`number\`?this.json(t):this.token(Jt)}pair(e,t){this.word(e),this.word(t)}present(){this.token(0x7ff00005)}number(e){Kt[0]=e+0,this.word(qt[0]??0),this.word(qt[1]??0)}token(e){this.word(e),this.word(e)}word(e){let t=Math.imul(e,0xcc9e2d51);t=t<<15|t>>>17;let n=this.lo^Math.imul(t,461845907);n=n<<13|n>>>19,this.lo=Math.imul(n,5)+0xe6546b64|0;let r=this.hi^Math.imul(e^e>>>15,0x85ebca6b);r=Math.imul(r^r>>>13,0xc2b2ae35),this.hi=r^r>>>16}};function Zt(e){let t=e^e>>>16;return t=Math.imul(t,0x85ebca6b),t^=t>>>13,t=Math.imul(t,0xc2b2ae35),(t^t>>>16)>>>0}let K=new Xt,q=new Xt;function Qt(e,t,n,r,i,a){e.json(t.screen.x),e.json(t.screen.y),$t(e,t,n,r,i,a)}function $t(e,t,n,r,i,a){e.json(t.id),e.json(t.rank),e.json(t.screen.width),e.json(t.screen.height),e.json(t.size.width),e.json(t.size.height),e.pair(n,r),e.pair(i,a),e.json(t.opacity),e.numbers(t.bleed),e.flag(t.cast!==void 0),t.cast&&e.numbers(t.cast),e.flag(t.labelsInGlass)}function en(e,t){e.exact(t.length);for(let n of t)tn(e,n)}function tn(e,t){e.text(t.role),e.json(t.rect.x),e.json(t.rect.y),e.json(t.rect.width),e.json(t.rect.height),e.numbers(t.radii),e.optional(t.smoothing),e.json(t.lift),e.optional(t.expansion),e.optional(t.give?.[0]),e.optional(t.give?.[1]),e.json(t.magnify),e.json(t.alpha),e.json(t.merge),e.flag(!!t.taperMerge),e.numbers(t.tint),t.selectionColor&&e.numbers(t.selectionColor);for(let{to:n,color:r}of t.selectionInks??[])e.json(n),e.numbers(r);e.text(t.selectionLens??\`\`),e.flag(!!t.stretchLabels),e.json(t.light)}function nn(e,t){e.text(t.kind),e.text(t.appearance),e.json(t.frost),e.json(t.progressiveBlur??0),e.json(t.progressiveAngle??90),e.json(t.progressiveCurve??0),e.json(t.progressiveOver??0),e.text(t.progressiveSliver?.join()??\`\`),e.text(t.progressiveFalloff?.join()??\`\`),e.optional(t.blurGamma),e.json(t.frostSpread??-1),e.json(t.frostLow??0),e.json(t.frostTexture??0),e.flag(!!t.textureFollowsFrost),e.json(t.textureStyle??0),e.json(t.textureScale??1),e.json(t.bezel),e.json(t.pull),e.json(t.falloff),e.json(t.rimProfile??0),e.json(t.dispersion),e.json(t.sharp),e.json(t.rimSharp),e.json(t.lift),e.json(t.gain),e.json(t.curve),e.json(t.saturation),e.json(t.shine),e.json(t.sheen);for(let n of i)e.numbers(t.reflectionEdges?.[n]??a);e.json(t.reflectionFrost??0),e.json(t.hairline),e.json(t.hairlineCap),e.numbers(t.tint),e.flag(!!t.tintFlat),e.json(t.dim),rn(e,t.shadow),e.optional(t.lightAngle)}function rn(e,t){if(t===void 0)return e.optional(void 0);if(t===null)return e.optional(null);e.present(),e.json(t.x),e.json(t.y),e.json(t.blur),e.json(t.spread),e.numbers(t.color)}function an(e,t,n){return\`\${e.key}|\${t}|\${n}\`}let on=64;function J(e){return Math.round(e*64)}let sn=/* @__PURE__ */ new WeakMap;function cn(e){let{surface:t,set:n}=e,r=e.part?.read??e.read,{material:i}=t,a=i.progressiveBlur??0;if(a<=0)return[];let o=n.shapes[0],s=((i.progressiveAngle??90)%360+360)%360;if(!o||n.shapes.length!==1||s%90!=0||i.pull||i.dispersion)return G(a).map(e=>[e,r]);let{x:c,y:l,width:u,height:d}=o.rect,f=s%180==0,p=s>=180,m=f?u:d,h=Math.max(1,m-(i.progressiveOver??0)),g=sn.get(i);if(!g){let e=i.progressiveCurve??0,[t,n,r]=i.progressiveSliver??[0,0,1];g=_e(a,t>0?i=>ge(i,e)*r+(t>0?(1-r)*n*ge(Math.max(0,1-(1-i)*h/t),e):0):e),t||sn.set(i,g)}return g.map(({sigma:n,from:i,to:a})=>{let o=i<=0?-1e5:i*h-2,s=a>=1?1e5:a*h+2,[u,d]=p?[m-s,m-o]:[o,s],g=f?[c+u,-1e5,c+d,1e5]:[-1e5,l+u,1e5,l+d];return[n,N(Tt(t,e.scale,g),r)]})}function ln(e,t){return[e[0]/t,e[1]/t,e[2]/t,e[3]/t]}function un(e,t){if(e.length!==t.length)return!1;for(let n=0;n<e.length;n+=1)if(e[n]!==t[n])return!1;return!0}function dn(e,t){return Math.ceil(e/t)*t}var fn=class{width;height;steps=[[0,0]];used=0;constructor(e,t){this.width=e,this.height=t}place(e,t){let{steps:n}=this,r=-1,i=0,a=1/0;for(let t=0;t<n.length;t+=1){let o=n[t][0];if(o+e>this.width)break;let s=0;for(let r=t;r<n.length&&n[r][0]<o+e;r+=1)s=Math.max(s,n[r][1]);s<a&&([r,i,a]=[t,o,s])}if(r<0||a+t>this.height)return null;let o=i+e,s=r,c=0;for(;s<n.length&&n[s][0]<o;)c=n[s++][1];let l=o<this.width&&n[s]?.[0]!==o?[[o,c]]:[];return n.splice(r,s-r,[i,a+t],...l),this.used=Math.max(this.used,a+t),[i,a]}reset(){this.steps=[[0,0]],this.used=0}};let pn=globalThis,mn={antialias:!1,alpha:!0,premultipliedAlpha:!0,preserveDrawingBuffer:!1,powerPreference:\`high-performance\`,depth:!1,stencil:!1},Y=null,hn=null,gn=!1,_n=!1,vn=null,X=0,yn=null,Z,bn,xn=-1/0,Sn,Q,Cn=!1,wn=[],Tn=null;function En(){Tn||(Tn=new MessageChannel,Tn.port1.onmessage=e=>{_n&&Un(\`worker.commit\`,performance.now()-e.data)}),Tn.port2.postMessage(performance.now())}let Dn=/* @__PURE__ */ new Set,On=/* @__PURE__ */ new Map,kn,An=.02,jn,Mn=/* @__PURE__ */ new Map;function Nn(){if(jn!==void 0||!Y||Y.lost)return;let e=Y.nextReadingPollMs(4);e>=0&&(jn=setTimeout(Pn,e))}function Pn(){if(jn=void 0,!Y||Y.lost)return;let e;try{e=Y.readings()}catch(e){$(qn(e));return}let t=[];for(let n of e){let e=Mn.get(n.id);e&&Math.abs(e.luma-n.luma)<An&&Math.abs(e.contrast-n.contrast)<An&&Math.abs(e.bright-n.bright)<An&&Math.abs(e.detail-n.detail)<An||(Mn.set(n.id,n),t.push(n))}t.length&&Fn({type:\`backdrop\`,readings:t,epoch:X}),Nn()}function Fn(e){pn.postMessage(e)}function $(e){Dn.has(e)||(Dn.add(e),Fn({type:\`error\`,message:e,epoch:X}))}function In(e){if(gn=e.pictures,_n=e.telemetry,X=e.epoch??0,typeof OffscreenCanvas>\`u\`){$(\`OffscreenCanvas is not available in workers here, so glass cannot be drawn\`);return}if(gn&&!vn)try{vn=/* @__PURE__ */ new ArrayBuffer(268435456)}catch{}hn=new OffscreenCanvas(256,256);let t=hn.getContext(\`webgl2\`,{...mn,desynchronized:gn});if(!t)$(\`WebGL2 is not available in workers here, so glass cannot be drawn\`);else{hn.addEventListener(\`webglcontextlost\`,e=>{e.preventDefault(),Y?.lose(),Cn=!1,Q&&clearTimeout(Q),Q=void 0,Fn({type:\`lost\`,epoch:X})}),hn.addEventListener(\`webglcontextrestored\`,()=>{let e=hn?.getContext(\`webgl2\`,{...mn,desynchronized:gn})??null;if(Y&&e){try{Y.restore(e)}catch(e){$(qn(e));return}Fn({type:\`ready\`,epoch:X})}});try{Y=new mt(hn,t,gn)}catch(e){$(qn(e));return}Ln()}}function Ln(){Sn=void 0;let e=Y;if(!e)return;let t;try{t=e.start()}catch(t){Y=null,e.dispose(),$(qn(t));return}t?Fn({type:\`ready\`,epoch:X}):e.startPending&&(Sn=setTimeout(Ln,2))}function Rn(e){Q===void 0&&Cn&&Y&&!Y.lost&&(Q=setTimeout(zn,e))}function zn(){if(Q=void 0,!Y||Y.lost)return;if(!Y.linksInBackground){let e=performance.now()-xn;if(yn||Z!==void 0||e<300){Rn(Math.max(16,300-e));return}}let e;try{e=Y.warm(wn)}catch(e){$(qn(e));return}e&&Rn(Y.linksInBackground?16:300)}function Bn(e){X=e,Z&&clearTimeout(Z),Z=void 0,clearTimeout(bn),jn&&clearTimeout(jn),jn=void 0,yn=null,xn=-1/0,Q&&clearTimeout(Q),Q=void 0,Cn=!1,wn=[],Mn.clear(),Dn.clear(),Gn(!1),Y?.reset()}function Vn(){if(Z)return;let e=xn+6.25-performance.now();e<=0?Hn():Z=setTimeout(()=>{Z=void 0,Hn()},e)}function Hn(){if(!yn)return;if(Y&&!Y.lost&&!Y.ready){Z=setTimeout(()=>{Z=void 0,Hn()},1);return}let e=yn;yn=null,clearTimeout(bn);let t=performance.now();xn=t;let n=null;if(Y&&!Y.lost)try{n=Y.render(e)}catch(e){$(qn(e))}if(Nn(),!n||Y?.lost)return;n.held&&(bn=setTimeout(()=>{yn??=e,Vn()},n.held));let r=Y?.takePictures()??[],i={type:\`presented\`,sequence:e.sequence,at:performance.timeOrigin+performance.now(),...n.redrawn&&{redrawn:n.redrawn},...r.length&&{pictures:r},epoch:X};pn.postMessage(i,r.map(({bitmap:e})=>e)),Cn||(Cn=!0,Rn(32)),_n&&(En(),Un(\`worker.present\`,performance.now()-t),Un(\`worker.underlay\`,n.underlay),Un(\`worker.frost\`,n.frost),Un(\`worker.glass\`,n.glass,n.surfaces),Un(\`worker.copy\`,n.copy,n.surfaces),n.partial&&Un(\`worker.partial\`,0,n.partial),Un(\`worker.kpx\`,0,Math.round(n.pixels/1e3)),kn||=setTimeout(Wn,250))}function Un(e,t,n=1){let r=On.get(e);r?(r.count+=n,r.ms+=t):On.set(e,{count:n,ms:t})}function Wn(){if(kn=void 0,!On.size)return;let e={};for(let[t,n]of On)e[t]={count:n.count,ms:n.ms};On.clear(),Fn({type:\`telemetry\`,counters:e,epoch:X})}function Gn(e){e!==_n&&(_n=e,e||(On.clear(),kn&&clearTimeout(kn),kn=void 0))}function Kn(){Z&&clearTimeout(Z),clearTimeout(bn),Sn&&clearTimeout(Sn),Q&&clearTimeout(Q),kn&&clearTimeout(kn),jn&&clearTimeout(jn),Y?.dispose(),Y=null,hn=null,vn=null,pn.close()}function qn(e){return e instanceof Error?e.message:String(e)}function Jn(e){switch(e.type){case\`start\`:In(e);return;case\`attach\`:Y?.attach(e.surface,e.canvas,e.cast);return;case\`detach\`:Y?.detach(e.surface),Mn.delete(e.surface);return;case\`display\`:if(Y)Y.display(e.patch);else for(let t of e.patch.bitmaps)t.image.close();return;case\`frame\`:if(!Y)return;yn=Y.complete(e),Vn();return;case\`telemetry\`:Gn(e.enabled);return;case\`prepare\`:wn=e.motion,Rn(16);return;case\`reset\`:Bn(e.epoch);return;case\`dispose\`:Kn();return}}pn.addEventListener(\`message\`,e=>{try{Jn(e.data)}catch(e){$(qn(e))}})})();`,r=typeof self<`u`&&self.Blob&&new Blob([`(self.URL || self.webkitURL).revokeObjectURL(self.location.href);`,n],{type:`text/javascript;charset=utf-8`});function i(e){let t;try{if(t=r&&(self.URL||self.webkitURL).createObjectURL(r),!t)throw``;let n=new Worker(t,{name:e?.name});return n.addEventListener(`error`,()=>{(self.URL||self.webkitURL).revokeObjectURL(t)}),n}catch{return new Worker(`data:text/javascript;charset=utf-8,`+encodeURIComponent(n),{name:e?.name})}}var a=()=>typeof Worker<`u`&&typeof OffscreenCanvas<`u`&&typeof HTMLCanvasElement<`u`&&`transferControlToOffscreen`in HTMLCanvasElement.prototype,o=null,s=15e3,c=15e3,l=1,u=!1;function d(){if(!o)return;let e=o;o=null,e.idleTimer!==void 0&&clearTimeout(e.idleTimer),e.detach(),e.worker.postMessage({type:`dispose`},[])}function f(){u||typeof window>`u`||(u=!0,window.addEventListener(`pagehide`,d,{passive:!0}))}var p=!1,m=()=>{p||(p=!0,typeof performance<`u`&&typeof performance.mark==`function`&&performance.mark(`liquid-glass:worker`))};function h(){if(o||!a())return;let e=t();try{let t=new i({name:`liquid-glass`}),n=e=>{e.data.type===`error`&&(s.failure=e.data.message),e.data.type===`lost`&&(s.ready=!1),e.data.type===`ready`&&(s.ready=!0,m())},r=e=>{e.preventDefault(),s.failure=e.message||`The glass worker failed to start`},a=l++,s={worker:t,pictures:e,ready:!1,epoch:a,failure:null,detach:()=>{t.removeEventListener(`message`,n),t.removeEventListener(`error`,r)}};t.addEventListener(`message`,n),t.addEventListener(`error`,r);let c={type:`start`,pictures:e,telemetry:!1,epoch:a};t.postMessage(c,[]),o=s,f()}catch{}}function g(e){if(e.type===`presented`)for(let{bitmap:t}of e.pictures??[])t.close()}function _(t,n){for(let{bitmap:r,parts:i}of t){for(let t of i){let i=n.get(t.surface)?.[t.cast?`cast`:`glass`];if(!i)continue;let{width:a,height:o,canvasWidth:s,canvasHeight:c,dx:l,dy:u}=t;i.width!==s&&(i.width=s),i.height!==c&&(i.height=c);let d=i.getContext(`2d`);d&&(e(d,l,u,a,o),d.drawImage(r,t.x,t.y,a,o,l,u,a,o))}r.close()}}function v(e){let t=new Set,n=new Set,r=[],u=null,p=!1,h=!1,v=0,y=null,b=null,x,S=new Map,C=t=>{p||(p=!0,clearTimeout(x),r.length=0,b?.(),b=null,u?.terminate(),u=null,e.onError(t))},w=()=>{clearTimeout(x),x=setTimeout(()=>C(`The glass worker stopped responding`),c)},T=(e,t=[])=>{if(!u||p)return!1;try{return u.postMessage(e,t),!0}catch(e){return C(e instanceof Error?e.message:String(e)),!1}};if(!a())queueMicrotask(()=>C(`This browser cannot hand canvases to a worker (OffscreenCanvas), so glass cannot be drawn`));else try{let a=null;if(o){let t=o;o=null,t.idleTimer!==void 0&&clearTimeout(t.idleTimer),t.detach(),t.pictures===e.pictures?a=t:t.worker.terminate()}let s=a?.worker??new i({name:`liquid-glass`});u=s,h=a?.ready??!1,h||w(),v=a?a.epoch:l++,a?.failure&&queueMicrotask(()=>C(a.failure??``));let c=i=>{let a=i.data;if(a.epoch!==void 0&&a.epoch!==v)return g(a);switch(a.type){case`presented`:{for(a.pictures&&_(a.pictures,S);r.length&&(r[0]??1/0)<=a.sequence;)r.shift();r.length?w():clearTimeout(x);let n=a.at-performance.timeOrigin;for(let e of t)e(a.sequence,n);a.redrawn&&e.telemetry.frame(n,a.redrawn);return}case`backdrop`:for(let e of n)e(a.readings);return;case`telemetry`:e.telemetry.merge(a.counters);return;case`error`:C(a.message);return;case`lost`:h=!1,r.length=0,w(),e.onLost();return;case`ready`:clearTimeout(x),h=!0,m(),e.onReady();return}},d=e=>{e.preventDefault(),C(e.message||`The glass worker failed to start`)};s.addEventListener(`message`,c),s.addEventListener(`error`,d),b=()=>{s.removeEventListener(`message`,c),s.removeEventListener(`error`,d)};let f=e.telemetry;T(a?{type:`telemetry`,enabled:f.workerWanted}:{type:`start`,pictures:e.pictures,telemetry:f.workerWanted,epoch:v}),y=f.watchWorkerWanted(e=>T({type:`telemetry`,enabled:e}))}catch(e){queueMicrotask(()=>C(e instanceof Error?e.message:String(e)))}return{attach(t,n,r=!1){if(!u||p)return;if(e.pictures){S.set(t,r?{glass:null,...S.get(t),cast:n}:{glass:n,cast:null}),T({type:`attach`,surface:t,canvas:null,cast:r});return}let i;try{i=n.transferControlToOffscreen()}catch(e){C(e instanceof Error?e.message:String(e));return}T({type:`attach`,surface:t,canvas:i,cast:r},[i])},detach(e){S.delete(e),T({type:`detach`,surface:e})},display(e,t){if(!T({type:`display`,patch:e},t))for(let t of e.bitmaps)t.image.close()},frame(t){let n={type:`frame`,...t};T(e.telemetry.tracing?{...n,trace:!0}:n)&&(r.length||w(),r.push(t.sequence))},prepare(e){T({type:`prepare`,motion:e})},inFlight(){return h&&!p?r.length:1/0},onPresented(e){return t.add(e),()=>t.delete(e)},onBackdrop(e){return n.add(e),()=>n.delete(e)},dispose(){clearTimeout(x);let i=u,a=i!==null&&!p&&h&&o===null;if(b?.(),b=null,y?.(),y=null,u=null,p=!0,r.length=0,t.clear(),n.clear(),S.clear(),a){let t=l++,n=e=>{if(e.data.epoch!==void 0&&e.data.epoch!==t)return g(e.data);e.data.type===`error`&&(a.failure=e.data.message),e.data.type===`lost`&&(a.ready=!1),e.data.type===`ready`&&(a.ready=!0)},r=e=>{e.preventDefault(),a.failure=e.message||`The glass worker failed`},a={worker:i,pictures:e.pictures,ready:!0,epoch:t,failure:null,detach:()=>{i.removeEventListener(`message`,n),i.removeEventListener(`error`,r)},idleTimer:setTimeout(()=>{o===a&&d()},s)};i.addEventListener(`message`,n),i.addEventListener(`error`,r);let c={type:`reset`,epoch:t};i.postMessage(c,[]),o=a,f()}else i&&(i.postMessage({type:`dispose`},[]),h||setTimeout(()=>i.terminate(),2e3))}}}export{v as createRenderClient,_ as showPictures,h as warmRenderWorker};