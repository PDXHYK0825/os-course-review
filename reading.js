(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const state = window.StudyProgress;
  const sets = window.READING_SETS;
  const guide = window.READING_GUIDE;
  const lookup = new Map(sets.map(g=>[g.id,g]));
  const units = guide.map((_,u)=>sets.filter(g=>g.u===u));
  const all = sets.flatMap(g => g.qs.map((q,i)=>Object.assign(q,{id:g.id+'_'+i,gid:g.id,i})));
  const byId = new Map(all.map(q=>[q.id,q]));
  const text = x => String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = n => String(n).padStart(2,'0');
  const pageLabel = g => '第 '+g.lo+(g.lo===g.hi?'':'–'+g.hi)+' 页';
  const icon = s=>`<i aria-hidden="true" class="bi bi-${s}"></i>`;
  const stored = q=>state.get('d:'+q.id);
  const done = q=>!!stored(q) && stored(q)!=='0';
  const wrong = q=>state.get('w:'+q.id)==='1';
  const count = qs => qs.filter(done).length;
  const meter = qs => `<div class="meter"><i style="width:${100*count(qs)/(qs.length||1)}%"></i></div>`;
  const progress = qs => `${count(qs)} / ${qs.length}`;
  const topics = [
    ['tf','判断正误','先练推理错误，再辨析各章理论和原文中的事实。'],
    ['word','语境词义','先做混合猜词题，自己找出举例、同义改写和转折对比等线索。'],
    ['idea','段落主旨','先练第 2 章课文，再找藏在段中、段尾的主题句，归纳隐含主旨。'],
    ['tone','目的与语气','先在同一段里判断写作目的和语气，留意反讽。'],
    ['argument','论证','先找论点、排除无关证据，再判断论据是否充分，辨析常见谬误。'],
    ['mix','综合阅读','先做能同时练到推断、语气和主旨的阅读题，课后讨论放在最后。'],
    ['trans','英译汉','先练让步、比较和多层从句，翻译后对照参考译文自评。']
  ];
  function topical(g,q,t) {
    const n=q.i+1, review=g.id.endsWith('r4');
    if(g.id.endsWith('d'))return !t||t==='wrong'||t==='mix';
    if(g.id.endsWith('theory'))return !t||t==='wrong'||t==='tf';
    if(g.id==='u2r4'&&t==='idea')return [6,7,9,10].includes(n);
    const combined=g.u===12;
    switch(t) {
      case 'tf':return q.o?.join('')==='TF';
      case 'word':return g.u===1 || (g.u===11&&n<=2) || (review&&n<=(g.u===2?5:2)) || (combined&&n===1);
      case 'idea':return (g.u===2||g.u===4)&&(!review||n>(g.u===2?5:2))||g.u===11&&n>=3&&n<=5&&q.o?.join('')!=='TF'||combined&&n===8||g.id==='u12t6'&&n===7;
      case 'tone':return g.u===9&&(!review||n>2)||g.id==='u12t6'&&(n===5||n===6)||g.id==='u12t14'&&n===6;
      case 'argument':return g.u===10&&(!review||n>2)||g.u===13;
      case 'mix':return g.u===11||g.u===12||review;
      case 'trans':return g.u===14;
      default:return true;
    }
  }
  // 同一篇在不同专项的价值不同。按期末题型、重点原文和易混考点分别推荐。
  const topicOrder = {
    tf: [
      'u13r1','u9theory','u8r1','u7theory','u5theory','u1theory','u3theory','u5r1','u3r1',
      'u11s3','u11s7','u11s9','u11s1','u11s5','u11s10'
    ],
    word: [
      'u1m3','u1m4','u2r4','u1p4','u1p3','u1p1','u1p2','u1r1','u1r4','u1m1','u1m2',
      'u12t13','u12t14','u12t3','u12t1','u12t10','u12t6','u1r2','u1m5','u1m6',
      'u12t5','u12t8','u12t7','u12t9','u12t11','u12t4','u12t2','u12t12','u12t15',
      'u11s4','u9r4','u10r4','u11s7','u8r4','u11s3','u4r4','u11s9','u11s2','u7r4',
      'u11s1','u5r4','u11s6','u6r4','u11s8','u3r4','u11s5','u11s10','u1r3','u1start'
    ],
    idea: [
      'u2r4','u2p8','u2r3','u4p2','u2m5','u2m6','u12t6','u4p1','u2m4','u2m3',
      'u2p7','u2p6','u4r3','u4m2','u4m3','u4m1','u4r2','u4r4','u4m6','u4m4','u4m5',
      'u11s4','u12t14','u12t9','u12t13','u12t11','u11s7','u12t8','u11s3','u12t7',
      'u4p3','u4p5','u4p4','u11s9','u11s6','u11s2','u11s1','u11s8','u11s5','u11s10',
      'u12t4','u12t5','u12t15','u12t12','u12t2','u12t3','u12t1','u12t10',
      'u2r2','u2m2','u2m1','u2r1','u4r1','u2p5','u2p4','u2p3','u2p1','u2p2'
    ],
    tone: [
      'u9m5','u9m6','u9p4','u12t6','u9p6','u9r4','u12t14','u9m1','u9m2',
      'u9r3','u9p5','u9m4','u9m3','u9p3','u9r2','u9p2','u9p1','u9r1'
    ],
    argument: [
      'u10m5','u10m6','u10r3','u13r1','u13r2','u13r3','u10m4','u10m3','u10r4',
      'u10m2','u10r2','u10m1','u10p2','u10p4','u10p3','u10p6','u10p5',
      'u13p3','u13p4','u13p6','u13p1','u13p5','u13p2','u10p1','u10r1'
    ],
    mix: [
      'u12t6','u12t14','u12t13','u11s4','u12t8','u12t11','u12t15','u2r4','u12t5',
      'u12t4','u11s7','u12t9','u9r4','u12t2','u11s3','u12t7','u12t10','u10r4',
      'u12t12','u11s9','u12t1','u12t3','u8r4','u11s2','u4r4','u11s1','u11s6',
      'u11s8','u11s5','u11s10','u7r4','u5r4','u6r4','u1r4','u3r4',
      'u11s4d','u2r4d','u10r4d','u11s7d','u9r4d','u11s3d','u8r4d','u11s9d','u4r4d','u11s2d',
      'u11s1d','u11s8d','u7r4d','u11s6d','u11s5d','u5r4d','u11s10d','u6r4d','u1r4d','u3r4d'
    ],
    trans: [
      'u14t6','u14t5','u14t9','u14t1','u14t11','u14t2','u14t3','u14t8','u14t10','u14t7','u14t4'
    ]
  };
  // 按原组内的第几个作答项指定优先题。共用语段的连问保持相邻，综合阅读整篇连做。
  const questionOrder = {
    tf: {u13r1:[3,1,2],u11s3:[19,14,16,17,6],u11s1:[15,5]},
    word: {
      u1m3:[6,8,5,4,1,7,2,3,9,10],u1m4:[4,6,2,5,1,3,9,7,10,8],
      u2r4:[3,2,4,5,1],u1p4:[2,4,3,6],u1p3:[2,3,1,7],u1r1:[3,4,2,5,1]
    },
    idea: {
      u2p8:[3,2,4,1,5],u2r3:[3,4,1,5,2],u4p2:[3,4,1,2],
      u2m5:[2,1,3,5,4],u2m6:[5,4,1,3,2],u2m4:[1,2,4,5,3],u2m3:[3,2,5,1,4]
    },
    tone: {
      u9m5:[7,8,5,6,1,2,3,4],u9m6:[5,6,7,8,1,2,3,4],u9p4:[5,4,3,1,2]
    },
    argument: {
      // 两套 Mastery Test 的第 5、6 个作答项是同段的原题 9、10，分别找论点和无关句。
      u10m5:[5,6,4,3,1,2],u10m6:[5,6,4,3,2,1],u10r3:[1,3,2,4,5],
      u13r1:[3,4,5,1,2],u13r2:[1,2,3,4,5,6,8,7,10,9],u13r3:[3,2,1,4,5,7,6,8,9,10]
    }
  };
  // 只排序筛选出的副本。新增题未指定优先级时排在后面，原题 ID 和进度键不变。
  function prioritize(list,order,key){
    if(!order)return list;
    const rank=new Map(order.map((id,i)=>[id,i]));
    const score=x=>rank.get(key(x))??order.length;
    return list.sort((a,b)=>score(a)-score(b));
  }
  const byTopic = Object.fromEntries(topics.map(([t])=>{
    const list=sets.filter(g=>g.qs.some(q=>topical(g,q,t)));
    return [t,prioritize(list,topicOrder[t],g=>g.id)];
  }));
  const visible = (g,t)=>prioritize(g.qs.filter(q=>topical(g,q,t)),questionOrder[t]?.[g.id],q=>q.i+1);
  let route,group,item,subset,topic,pg,zoom=100,inputs=[],revealed=false,redo=false,toastTimer,attempt,resetScope,bookmark,jumpBook;
  const main=$('learn');
  function toast(s){
    $('notice').hidden=false;
    $('notice').textContent=s;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('notice').hidden=true,2800);
  }
  window.setupProfile(toast);
  function path(q,t='',page=''){return 'do/'+q.gid+'/'+q.i+'/'+(t||'set')+(page?'/'+page:'')}
  function go(fragment){
    if(location.hash==='#/'+fragment) navigate(true);
    else location.hash='/'+fragment;
  }
  function links(){
    const pos=state.get('position')||'';
    const resume=/^(do|page)\/[a-z0-9/_-]+$/.test(pos);
    const active=(topic==='wrong'||route[0]==='wrong')?'wrong':(topic||route[0]==='topics')?'topics':'units';
    $('road').innerHTML=[['units','章节学习'],['topics','专项训练'],['wrong','未掌握 · '+all.filter(wrong).length]].map(([id,title])=>`<a href="#/${id}" ${active===id?'aria-current="page"':''}>${title}</a>`).join('')+
      '<a class="mock-link" href="./mock.html">期末模拟考试</a>'+
      (resume?`<a class="resume" href="#/${pos}">${icon('arrow-return-right')} 继续练习</a>`:'');
    $('account').innerHTML=icon(state.user?'cloud-check':'cloud-arrow-up')+'<span>'+(state.user?'我的进度':'同步进度')+'</span>';
  }
  function back(href,name){return `<a class="rback" href="#/${href}">${icon('chevron-left')} ${text(name)}</a>`}
  function head(k,title,details,right=''){
    return `<section class="readhero"><div><div class="smallcap">${text(k)}</div><h1>${text(title)}</h1><p>${text(details)}</p></div>${right}</section>`;
  }
  function summary(qs){
    return `<div class="readsummary">已完成 <strong>${progress(qs)}</strong>${meter(qs)}<small>${qs.filter(wrong).length} 项未掌握</small></div>`;
  }
  function unitCard(u){
    const [cn,en,from,to]=guide[u],qs=units[u].flatMap(g=>g.qs);
    return `<a class="unitcard" href="#/unit/${u}"><span class="unitno">${u<11?'UNIT '+num(u):'专题 '+num(u-10)}${[1,2,8,9,10,13].includes(u)?'<b>重点</b>':''}</span><h3>${cn}</h3><p>${text(en)}</p><div class="unitmeta"><span>第 ${from}–${to} 页</span><span>${progress(qs)}</span></div>${meter(qs)}</a>`
  }
  function resetButton(label){return `<button class="lite" id="reset-en">${icon('arrow-repeat')} ${label}</button>`}
  function home(){
    main.innerHTML=head('COLLEGE READING   /   第四版','章节学习','从知识点回到原文，按教材顺序完成练习。',summary(all))+
      `<div class="fast"><a href="#/unit/2">重点 · Main Ideas ↗</a><a href="#/${path(visible(lookup.get('u13r1'),'tf')[0],'tf')}">判断正误 · 推理错误 ↗</a><a href="#/unit/1">语境猜词 · 例句与练习 ↗</a></div>
      <div class="linehead"><h2>教材单元</h2>${resetButton('重置英语进度')}</div><div class="unitgrid">${Array.from({length:10},(_,i)=>unitCard(i+1)).join('')}</div>
      <div class="linehead"><h2>精选阅读与补充练习</h2></div><div class="unitgrid">${[11,12,13].map(unitCard).join('')}<a class="unitcard" href="#/topics/trans"><span class="unitno">TRANSLATION</span><h3>英译汉</h3><p>期末复习计划选句</p><div class="unitmeta"><span>长难句精读</span><span>${progress(units[14].flatMap(g=>g.qs))}</span></div>${meter(units[14].flatMap(g=>g.qs))}</a></div>`;
    $('reset-en').onclick=()=>confirmReset(0);
  }
  function listRow(g,t){
    const qs=visible(g,t);
    const q=qs.find(x=>!done(x))||qs[0];
    const label=t&&g.u<=10?'U'+g.u+' · ':g.u===13?'推理错误 · ':'';
    return `<a class="rrow" href="#/${path(q,t)}"><div><b>${text(label+g.name)}</b><small>${pageLabel(g)}${g.source?'　'+text(g.source):''}</small></div><span class="score ${count(qs)===qs.length?'complete':''}">${progress(qs)}</span>${icon('chevron-right')}</a>`;
  }
  function unit(u){
    const [cn,en,from,to,note,sections]=guide[u],qs=units[u].flatMap(g=>g.qs);
    main.innerHTML=back('units','章节学习')+head((u<11?'UNIT '+num(u)+'   /   ':'')+en,cn,note,summary(qs))+
      `<div class="linehead"><h2>知识点与例句</h2><a class="lite" href="#/page/${u}/${from}">读原页 ${from}–${to} ${icon('chevron-right')}</a></div>
      <section class="concepts">${sections.map(([p,title,body],i)=>`<details ${i===0?'open':''}><summary>${text(title)}<small>p. ${p}</small></summary><p>${text(body)}</p><a class="leaf" href="#/page/${u}/${p}">读教材第 ${p} 页 ↗</a></details>`).join('')}</section>
      <div class="linehead"><h2>配套练习</h2>${resetButton('重置本章')}</div>
      <section class="rlist">${units[u].map(g=>listRow(g,'')).join('')}</section>
      ${u===10?'<a href="#/unit/13" class="nextunit">继续复习推理错误 →</a>':u<13?`<a href="#/unit/${u+1}" class="nextunit">下一章 · ${guide[u+1][0]} →</a>`:''}`;
    $('reset-en').onclick=()=>confirmReset(u);
  }
  function topicIndex(){
    main.innerHTML=head('SKILL PRACTICE   /   期末复习','专项训练','每个专项优先练典型题和易错题。作答记录与章节学习共用。')+
      '<div class="topicrows">'+topics.map(([t,name,hint],i)=>{
        const qs=byTopic[t].flatMap(g=>visible(g,t));
        return `<a class="rrow" href="#/topics/${t}"><span class="topicnum">${num(i+1)}</span><div><b>${name}</b><small>${hint}</small></div><span class="score">${progress(qs)}</span>${icon('chevron-right')}</a>`
      }).join('')+'</div>';
  }
  function special(t){
    const [,name,hint]=topics.find(([key])=>key===t);
    const gs=byTopic[t],qs=gs.flatMap(g=>visible(g,t));
    main.innerHTML=back('topics','专项训练')+head('SKILL PRACTICE',name,hint,summary(qs))+
      `<div class="linehead"><h2>按复习价值排序</h2><a class="leaf" href="#/${path(qs.find(q=>!done(q))||qs[0],t)}">继续本专项 →</a></div><section class="rlist">${gs.map(g=>listRow(g,t)).join('')}</section>`;
  }
  function notebook(){
    const misses=all.filter(wrong);
    main.innerHTML=head('REVIEW   /   大英阅读进阶','未掌握',misses.length?'重练时先隐藏之前的答案。答对或自评掌握后，会从这里移出。':'还没有未掌握的题。答错或标记「蒙对了」的题会收在这里。')+
      (misses.length?`<div class="linehead"><h2>${misses.length} 项待重练</h2><a href="#/${path(misses[0],'wrong')}" class="leaf">从第一题开始 →</a></div><section class="rlist">${misses.map(q=>{
        const g=lookup.get(q.gid);
        return `<a class="rrow" href="#/${path(q,'wrong')}"><div><b>${text(g.name)} · ${text(q.n)}</b><small>${guide[g.u][0]}　${pageLabel(g)}</small></div>${icon('chevron-right')}</a>`
      }).join('')}</section>`:'<a class="nextunit" href="#/units">返回章节学习 →</a>');
  }
  function confirmReset(u){
    resetScope=u;
    $('clear-copy').textContent='清空'+(u?'「'+guide[u][0]+'」':'全部英语')+'的完成记录和作答，保留未掌握标记。操作系统记录不受影响。';
    $('clear').returnValue='';
    $('clear').showModal();
  }
  $('clear').addEventListener('close',()=>{
    if($('clear').returnValue!=='confirm')return;
    const changes=all.filter(q=>(!resetScope||lookup.get(q.gid).u===resetScope)&&done(q)).map(q=>['d:'+q.id,'0']);
    const pos=state.get('position')?.split('/');
    if(!resetScope || (pos?.[0]==='do'?lookup.get(pos[1])?.u===resetScope:Number(pos?.[1])===resetScope))
      changes.push(['position',resetScope?'page/'+resetScope+'/'+guide[resetScope][2]:'units']);
    if(changes.length)state.mark(changes);
    navigate(false);
    toast('已重置，未掌握记录仍保留');
  });
  function range(a,b){return Array.from({length:b-a+1},(_,i)=>a+i)}
  // Printed paragraph, page, vertical position and column in the two-column reading.
  const healthParagraphs={
    2:[78,157,0],4:[78,1189,0],5:[78,171,1],7:[78,1282,1],9:[79,283,0],10:[79,1072,0]
  };
  const healthQuestions=[4,5,7,9,10,2,4,5,5,10];
  // 重排后可能直接从半页处开始，补齐这些题在扫描页上缺少的纵坐标。
  const practiceY={
    u2r4_2:990,u2r4_3:1320,u1p4_9:900,u2r3_2:655,u2m3_1:735,
    u4p2_0:190,u4p2_1:1050,u4p2_2:290,u4p2_3:930,
    u10m5_0:435,u10m5_1:860,u10m6_0:435,u10m6_1:860
  };
  function positionScan(page,y,right=false,offset=28){
    if(!y)return;
    const scan=$('scan'),q=item;
    function position(){
      if(scan!==$('scan')||pg!==page||q!==item)return;
      $('paper').scrollTop=Math.max(0,scan.clientHeight*y/1978-offset);
      if(right)$('paper').scrollLeft=scan.clientWidth*0.49;
    }
    if(scan.complete)position();
    else scan.addEventListener('load',position,{once:true});
  }
  function renderBook(low,high,u,only){
    const b=$('book');
    const toolbar=`<div class="bookbar">
      <button title="上一页" aria-label="上一页" id="prevpage">${icon('chevron-left')}</button>
      <select id="folio" aria-label="选择教材页">${range(low,high).map(n=>`<option value="${n}">第 ${n} 页</option>`).join('')}</select>
      <button title="下一页" aria-label="下一页" id="nextpage">${icon('chevron-right')}</button>
      <div class="spacer"></div><button id="less" aria-label="缩小">−</button><button id="fit">100%</button><button id="more" aria-label="放大">＋</button>
      <a id="fullpage" target="_blank" rel="noopener" title="新标签打开原页" aria-label="新标签打开原页">↗</a></div>`;
    b.innerHTML=toolbar+`<div id="paper" tabindex="0"><img id="scan" alt="教材原页" draggable="false"></div>`;
    function size(n){
      zoom=Math.min(300,Math.max(75,n));
      $('scan').style.width=zoom+'%';$('fit').textContent=zoom+'%';
    }
    function show(n,user){
      pg=Math.max(low,Math.min(high,n));
      const url='assets/reading/'+pg+'.webp';
      $('scan').src=url;$('scan').alt=guide[u][0]+' · 教材印刷第 '+pg+' 页';
      $('fullpage').href=url;
      $('paper').scrollTo(0,0);
      $('folio').value=String(pg);
      $('prevpage').disabled=pg===low;
      $('nextpage').disabled=pg===high;
      if(user){
        const current=only?'page/'+u+'/'+pg:path(item,topic,pg);
        history.replaceState(null,'','#/'+current);
        if(topic!=='wrong')state.mark([['position',current]]);
      }
      if(n<high){const img=new Image();img.src='assets/reading/'+(pg+1)+'.webp'}
    }
    jumpBook=(page,y,right=false)=>{
      show(page,true);
      positionScan(page,y,right);
      if(matchMedia('(max-width: 800px)').matches)b.scrollIntoView({block:'start'});
    };
    $('folio').onchange=e=>show(+e.target.value,true);
    $('prevpage').onclick=()=>show(pg-1,true);
    $('nextpage').onclick=()=>show(pg+1,true);
    $('more').onclick=()=>size(zoom+25);
    $('less').onclick=()=>size(zoom-25);
    $('fit').onclick=()=>size(100);
    $('scan').ondblclick=()=>size(zoom===100?175:100);
    size(zoom);show(pg,false);
  }
  function bookOnly(u,p){
    const [cn,en,low,high]=guide[u];
    pg=Math.max(low,Math.min(high,p||low));
    main.innerHTML=back('unit/'+u,cn)+`<div class="pageheading"><h2>${text(en)}</h2><a href="#/${path(units[u][0].qs[0])}" class="leaf">配套练习 →</a></div><div class="book standalone" id="book"></div>`;
    renderBook(low,high,u,true);
  }


  function answerText(q){
    if(q.k==='~')return Array.from(q.a).map((x,j)=>String.fromCharCode(65+j)+' · '+x).join('　');
    if(q.k==='+')return Array.from(q.a).join('、');
    if(q.k==='#')return '第 '+q.a+' 句';
    if(q.k==='=')return q.a.split('/').join(' / ');
    return q.a;
  }
  function why(g,q){
    if(q.e)return q.e;
    if(q.k==='~'){
      if(q.o.includes('general'))return '主要细节把主旨说得更具体，次要细节进一步说明某条主要细节。';
      if(q.o.includes('MI'))return 'T 只点明话题，MI 说明作者对它的总判断，SD 提供事实或例子。这一组的概括句是 '+String.fromCharCode(65+q.a.indexOf('MI'))+'。';
      if(q.o.includes('P'))return '把 '+String.fromCharCode(65+q.a.indexOf('P'))+' 作为总观点，检查其他陈述是否回答“依据是什么”。P 表示观点，S 表示支撑，X 表示无关。';
      if(q.o.includes('G'))return 'G 是概括性词语，S 是被它包含的具体情况。';
      if(q.o.includes('tell'))return '小说常通过人物的言行展示含义，让读者推断，并不直接把结论告诉读者。';
      return '从主旨到主要细节，再到次要细节，信息逐层具体化。';
    }
    if(q.k==='+')return g.u===10?'把所选各项放在论点后面，逐一检查它们是否直接增加论点的可信度。仅提到同一对象还不够。':'选择有直接线索支持的陈述。只凭常识觉得可能的选项，还要回到文中的细节或图表核实。';
    if(q.k==='#')return '从第 '+q.a+' 句出发，核对其余句子是否都在解释、举例或补充这一观点。不要把只说明其中一点的细节选作主题句。';
    if(g.u===7&&['F','O','F+O'].includes(q.a))return ({F:'这部分陈述可以用记录、观察或报道核对，不依赖说话人的偏好。',O:'这部分主要表达判断或偏好，不同的人可以对同一材料得出不同评价。','F+O':'先划出可以核查的内容，再看带有褒贬或价值判断的措辞。二者同时出现，属于混合陈述。'})[q.a];
    if(q.k==='!'&&g.u===2&&g.id==='u2p2')return ['把“这位朋友很好”当作观点。三个理由都要描述行为，换个说法重复“人很好”不算证据。','每一项都要能具体指认，并且符合题干给出的共同类别。','给出三件能具体实现的事，逐一检查是否属于自己的目标。','三个理由都要能说明这名教师好在哪里，最好涉及不同的教学行为。','用具体经历解释这项工作为什么令人不快，避免把感受重复三遍。'][q.i];
    if(q.k==='!'&&g.u===7&&g.id==='u7p2')return '事实陈述可以核查。找出带有好坏判断的形容词，区分观点和可查证的信息。';
    if(q.o?.join('')==='TF')return q.a==='T'?'原文支持这一陈述。核对它描述的对象、程度和范围。':'原文不支持题干的完整说法。尤其要核对是否改变了范围、因果方向或观点归属。';
    if(q.o?.join('')==='IPE')return {I:'作者主要在解释现象或提供信息。',P:'作者希望改变读者的看法或促使读者行动。',E:'作者主要通过情节、幽默或语言效果吸引读者。'}[q.a];
    if(g.u===13){
      const n=g.id.includes('p')?Number(g.id.slice(-1))+1:(q.i<5?2:5)+q.a.charCodeAt(0)-65;
      return guide[13][5][n].slice(1).join('\n');
    }
    if(g.u===11){
      const i=Number(g.id.slice(4))-1;
      return ['注意 Vingo 与妻子约定的信号，树上的黄手帕回应了开头的悬念。','区分都市传说的共同结构与几则具体故事，特别留意故事在传播中发生的变化。','对照教室和餐馆里的两次经历。一次羞耻来自贫穷，另一次与自己未能及时帮助别人有关。','区分旁观者误判紧急程度和责任分散两个原因。结尾把研究结论转为行动建议。','按时间和电话记录还原事件，分清报道明确证实的细节和作者的推断。','演讲前适度紧张很常见，文中的准备方法和现场策略都在说明如何应对紧张。','看清先提出什么要求、何时改变条件，才能区分先小后大、先大后小和先承诺再告知条件。','注意证据、动机与司法裁决的区别。叙述者认为可能发生的事不等于陪审团的正式结论。','先区分人际距离和身体语言，再看例子是在展示情感、辅助言语还是调节对话。','把城市受到的规模限制与吸引人口的因素分开，检查疾病、建筑高度和人口密度的关系。'][i];
    }
    if(g.u===1)return '把词义代回原句。看举例、近义改写、对比或前后句的情境是否支持这一解释，排除只有字面相似的选项。';
    if(g.u===3)return '把答案放回提纲中。能统领其余信息的是主旨，直接解释主旨的是主要细节，说明某个细节的例子再低一级。';
    if(g.u===4)return '先找各段共同讨论的对象，再看哪句话概括了作者对它的判断。只解释其中一部分的说法，范围过窄。';
    if(g.u===5)return '把各点在脑中交换顺序。如果原意基本不变，多为列举。若先后颠倒使步骤或事件不再合理，则按时间关系理解。';
    if(g.u===6)return '先确定前后两部分的逻辑。具体情形用来说明概念，异同用来比较，解释某事为何发生时再找原因和结果。';
    if(g.u===8)return '从原页的措辞、行为或图表中找依据。推断需要原文支持，不能把可能的解释当成必然的结论。';
    if(g.u===9)return '先看作者希望读者知道、接受或感受什么，再找褒贬词、夸张或字面意思与真实态度的反差。';
    if(g.u===10)return '把论点写在前面，再逐条问“这能证明它吗”。区分证据无关、证据不足和仅仅重复论点。';
    return guide[g.u][5].findLast(([p])=>p<=g.lo)?.[2]||guide[g.u][4];
  }
  const normalize=s=>String(s).trim().toLowerCase().replace(/[.。]$/,'').replace(/\s+/g,' ');
  function correct(q,v){
    if(q.k==='!')return v==='yes';
    if(q.k==='=')return q.a.split('/').some(x=>normalize(x)===normalize(v));
    if(q.k==='~'||q.k==='+')return Array.from(q.a).join(',')===v;
    return q.a===v;
  }
  function chooseRow(q,j=-1){
    const val=j<0?inputs:inputs[j];
    return `<div class="pickline">${j<0?'':`<b>${String.fromCharCode(65+j)}</b>`}${q.o.map((o,i)=>{
      const selected=j<0?val.includes(o):val===o;
      return `<button class="pick" data-v="${i}" data-r="${j}" aria-pressed="${selected}">${text(o==='T'&&q.o.join('')==='TF'?'T · 正确':o==='F'&&q.o.join('')==='TF'?'F · 错误':o)}</button>`;
    }).join('')}</div>`
  }
  function controls(q){
    if(q.k==='!')return revealed?'':`<button class="primary wide" id="reveal">查看${group.u===14?'参考译文':'参考答案'}</button>`;
    if(q.k==='='||q.k==='#')return `<form id="write"><input id="word" autocomplete="off" maxlength="92" placeholder="${q.k==='#'?'填写原文主旨句编号':'填写英文答案'}" aria-label="填写答案" ${q.k==='#'?'inputmode="numeric"':''} required><button class="primary">提交</button></form>`;
    const submit=q.k!=='@';
    return (q.k==='~'?Array.from(q.a,(_,i)=>chooseRow(q,i)).join(''):chooseRow(q))+(submit?'<button class="primary wide" id="send">核对答案</button>':'')
  }
  function updatePills(){
    $('slots').innerHTML=subset.map(q=>`<button data-id="${q.id}" class="slot ${wrong(q)?'miss':done(q)?'did':''}" ${q===item?'aria-current="step"':''}>${text(q.n)}</button>`).join('');
    $('subset-progress').textContent=progress(subset);
  }
  function paint(){
    const q=item,g=group;
    const val=redo||topic==='wrong'?attempt:stored(q);
    const answered=!!val&&val!=='0';
    const open=q.k==='!';
    const shown=answered||revealed;
    const v=answered?val.slice(1):'';
    const good=answered&&correct(q,v);
    const answer=answerText(q);
    const label=q.k==='~'?'按原页各项顺序分类':q.k==='+'?'多选 · 选择所有符合项':q.k==='#'?'定位主旨句':q.k==='='?'填写答案':open?'独立思考后自评':'选出原页中的答案';
    const input=shown?'':controls(q);
    const result=shown?`<div class="answer ${answered&&!good?'bad':''}"><b>${answered?(good?(open?'已掌握':'回答正确'):(open?'未掌握':'回答有误')):'对照自评'}</b>
      ${answered&&!open?`<div class="mine">你的答案　${text(v)}</div>`:''}
      <p><strong>${open?'参考':'答案'}　</strong>${text(answer)}</p>
      <div class="reason">${text(why(g,q))}</div></div>
      ${open?`<div class="selfgrade"><button class="secondary" id="no">未掌握</button><button class="primary" id="yes">已掌握</button></div>`:''}
      <div class="extraact">${answered&&!open&&good?`<button class="lite" id="unsure">${wrong(q)?'移出未掌握':'蒙对了'}</button>`:''}<button class="lite" id="redo">重新作答</button></div>`:'';
    $('response').innerHTML=`<div class="qhead"><h3>${q.n.match(/^\d/) ? '第 '+q.n+' 题':text(q.n)}</h3><small>${label}</small></div>${q.prompt?`<blockquote>${text(q.prompt)}</blockquote>`:''}${g.u===14?`<p class="focusline">${text(g.name)}，请翻译这句话。</p>`:''}
      ${input}${result}<small class="sourcetag">${text(g.source||'教材第四版 · 配套答案')} · ${pageLabel(g)}</small>`;
    if($('write'))$('write').onsubmit=e=>{
      e.preventDefault();const v=$('word').value.trim();if(v)submit(v);
    };
    updatePills();
  }
  function submit(v){
    const q=item,ok=correct(q,v);
    attempt='@'+v;redo=false;
    state.mark([['d:'+q.id,attempt],['w:'+q.id,ok?'0':'1'],...(topic==='wrong'?[]:[['position',path(q,topic,pg)]])]);
    paint();links();
  }
  function action(ev){
    const btn=ev.target.closest('button');if(!btn)return;
    const q=item;
    if(btn.hasAttribute('data-v')){
      const opt=q.o[Number(btn.dataset.v)],r=Number(btn.dataset.r);
      if(q.k==='@')return submit(opt);
      if(q.k==='~')inputs[r]=opt;
      else if(inputs.includes(opt))inputs=inputs.filter(x=>x!==opt);
      else inputs.push(opt);
      paint();return;
    }
    switch(btn.id){
      case 'send':
        if(q.k==='~'&&Array.from(q.a).some((_,i)=>!inputs[i]))return toast('请完成每一行的分类');
        if(!inputs.length)return toast('请先选择答案');
        submit((q.k==='+'?q.o.filter(x=>inputs.includes(x)):inputs).join(','));return;
      case 'reveal':revealed=true;break;
      case 'yes':return submit('yes');
      case 'no':return submit('no');
      case 'redo':inputs=[];redo=true;attempt=null;revealed=false;break;
      case 'unsure':
        state.mark([['w:'+q.id,wrong(q)?'0':'1']]);
        toast(wrong(q)?'已加入未掌握':'已移出未掌握');
        links();break;
      default:return;
    }
    paint();
  }
  function next(delta){
    let idx=subset.indexOf(item)+delta;
    if(topic==='wrong'){
      const start=all.indexOf(item);
      const arr=delta>0?all.slice(start+1):all.slice(0,start).reverse();
      const q=arr.find(wrong);
      go(q?path(q,'wrong'):'wrong');return;
    }
    if(subset[idx])return go(path(subset[idx],topic));
    const ls=topic?byTopic[topic]:units[group.u],g=ls[ls.indexOf(group)+delta];
    if(!g)return go(topic?'topics/'+topic:'unit/'+group.u);
    const qs=visible(g,topic);
    go(path(delta>0?qs[0]:qs[qs.length-1],topic));
  }
  function exercise(g,i,t,p,manual){
    group=g;topic=Object.hasOwn(byTopic,t)||t==='wrong'?t:'';
    subset=visible(group,topic);
    if(topic==='wrong')subset=subset.filter(q=>wrong(q)||q.i===i);
    if(!subset.length){topic='';subset=g.qs}
    item=subset.find(q=>q.i===i)||subset[0];
    pg=p>=g.lo&&p<=g.hi?p:(item.page||g.lo);
    const dest=topic==='wrong'?'wrong':topic?'topics/'+topic:'unit/'+g.u;
    const caption=topic==='wrong'?'未掌握':topic?topics.find(k=>k[0]===topic)[1]:guide[g.u][0];
    const last=subset.at(-1)===item;
    const tail=topic!=='wrong'&&(topic?byTopic[topic]:units[g.u]).at(-1)===g;
    const keep=$('book')&&bookmark===g.id&&Number($('folio').value)===pg;
    const book=keep?$('book'):null;
    const para=g.id==='u2r4'?healthQuestions[item.i]:null;
    main.innerHTML=back(dest,caption)+`<div class="pageheading"><h2>${text(g.name)}</h2><small>${guide[g.u][0]} · ${pageLabel(g)}</small></div>
    <div class="desk"><div id="book" class="book"></div>
    <section class="sheet">
      <div class="readerlinks">${g.hi>g.lo?'<button class="lite" id="readStart">从头读 · p. '+g.lo+'</button>':''}${para?'<button class="lite" id="paragraph">读第 '+para+' 段</button>':''}<button class="lite" id="locate">${icon('crosshair')} 定位本题 · p. ${item.page||g.lo}</button></div>
      <div class="shead">${topic==='wrong'?'重练 · 原题号':'原题号'}<b id="subset-progress"></b></div>
      <div id="slots"></div><div id="response"></div>
      <div class="turn"><button class="secondary" id="prevq">${icon('chevron-left')} 上一题</button><button class="primary" id="nextq">${last&&topic!=='wrong'?(tail?'返回目录':'下一组'):'下一题'} ${icon('chevron-right')}</button></div>
    </section></div>`;
    if(keep)$('book').replaceWith(book);else renderBook(g.lo,g.hi,g.u,false);
    bookmark=g.id;
    if($('readStart'))$('readStart').onclick=()=>jumpBook(g.lo);
    if(para)$('paragraph').onclick=()=>jumpBook(...healthParagraphs[para]);
    const reordered=questionOrder[topic]?.[g.id];
    const y=item.y??(reordered?practiceY[item.id]:undefined);
    // 保留题干上方的共用语段，不改变用户翻到的其他原文页。
    if(reordered&&pg===item.page)positionScan(pg,y,false,$('paper').clientHeight*0.45);
    $('locate').onclick=()=>jumpBook(item.page||g.lo,y);
    $('slots').onclick=ev=>{
      const nextQ=byId.get(ev.target.dataset.id);
      if(nextQ)go(path(nextQ,topic));
    };
    $('response').onclick=action;
    $('prevq').onclick=()=>next(-1);
    $('nextq').onclick=()=>next(1);
    if(manual&&topic!=='wrong')state.mark([['position',path(item,topic,pg)]]);
    paint();
  }
  function navigate(manual){
    if($('clear').open)$('clear').close('cancel');
    const prevGroup=group;
    route=location.hash.replace(/^#\/?/,'').split('/');
    const [kind,key,a,b,c]=route;
    group=item=null;topic='';inputs=[];revealed=false;attempt=null;redo=false;
    if(kind==='do'&&lookup.has(key))exercise(lookup.get(key),Number(a),b,Number(c),manual);
    else if(kind==='unit'&&guide[+key]&&+key!==14)unit(+key);
    else if(kind==='page'&&guide[+key]&&+key!==14){
      bookOnly(+key,+a);
      if(manual)state.mark([['position','page/'+(+key)+'/'+pg]]);
    }
    else if(kind==='topics'){
      if(Object.hasOwn(byTopic,key)){topic=key;special(key)}
      else topicIndex();
    } else if(kind==='wrong')notebook();
    else home();
    if(!group)bookmark=null;
    document.title=(group?.name||main.querySelector('h1,h2')?.textContent||'阅读练习')+' · 大英阅读进阶';
    links();revision=snapshot();
    if(manual&&group&&prevGroup===group){
      if(matchMedia('(max-width: 800px)').matches)document.querySelector('.desk').scrollIntoView();
      else document.querySelector('.sheet').scrollTo(0,0);
    }else if(manual)window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',()=>navigate(true));
  let revision;
  function snapshot(){
    return item?[item.id,state.revision('d:'+item.id),state.revision('w:'+item.id)].join('/'):'';
  }
  window.addEventListener('os-progress',e=>{
    if(e.detail==='account'){navigate(false)}
    else if(e.detail==='remote'){
      links();
      if(item){
        if(revision&&revision!==snapshot()){attempt=null;redo=false;revealed=false;inputs=[];paint()}
        else updatePills();
      }else if(route[0]!=='page'&&!$('clear').open){
        const open=[...main.querySelectorAll('details')].map(d=>d.open);
        navigate(false);
        main.querySelectorAll('details').forEach((d,i)=>{if(i<open.length)d.open=open[i]});
      }
    }
    revision=snapshot();
  });
  navigate(false);
  if(state.storageWarning)toast('浏览器限制本地存储，本次练习可能无法保留。');
})();
