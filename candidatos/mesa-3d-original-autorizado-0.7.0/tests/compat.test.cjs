const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const orig=fs.readFileSync(__dirname+"/../original/popup.html","utf8");
const html=fs.readFileSync(__dirname+"/../extensao-navegadores/popup.html","utf8");
const ui=fs.readFileSync(__dirname+"/../extensao-navegadores/bv3d-ui.js","utf8");
test("popup 0.7.0: apenas duas inserções, painel oficial e abas sem alteração",()=>{
 const reverted=html.replace('<button id="bv3dTab" aria-expanded="false" hidden>3D · Originais autorizados</button><section id="bv3dPanel" class="panel hunter" hidden></section>','').replace('<script src="bv3d-core.js"></script><script src="bv3d-ui.js"></script>','');
 assert.equal(reverted,orig);assert.match(html,/data-kind="model"/);assert.match(html,/modelos3d-ui.js/);
});
test("mesa 3D abre e fecha com filtro; demais abas ocultam sem tocar no perfil ou rede",async()=>{
 const make=()=>({hidden:false,value:"",children:[],style:{},setAttribute(){},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(n,f){this[n]=f}});
 const panel=make(),toggle=make(),filter=make();filter.value="all";panel.hidden=true;let tabCalls=0;
 const doc={getElementById:id=>({bv3dTab:toggle,bv3dPanel:panel,filter,deskHeader:make()}[id]),createElement:()=>make()};
 const ctx={document:doc,MutationObserver:class{constructor(cb){this.cb=cb}observe(){}},globalThis:null,chrome:{tabs:{query:async()=>{tabCalls++;return []}}},BV3D:{web:()=>null},URLSearchParams,location:{search:""}};
 ctx.globalThis=ctx;vm.runInNewContext(ui,ctx);assert.equal(toggle.hidden,true);assert.equal(panel.hidden,true);
 filter.value="model";filter.change();assert.equal(toggle.hidden,false);assert.equal(tabCalls,0);
 toggle.onclick();assert.equal(panel.hidden,false);await new Promise(r=>setImmediate(r));assert.equal(tabCalls,1);
 filter.value="video";filter.change();assert.equal(toggle.hidden,true);assert.equal(panel.hidden,true);
});
