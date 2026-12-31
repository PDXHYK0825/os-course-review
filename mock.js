(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const app = $("exam"), store=window.StudyProgress;
  const esc = s => String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const mark = s => esc(s).replace(/\*([^*]+)\*/g,"<em>$1</em>");
  const two = i => String(i).padStart(2,"0");
  const titles=["正误判断","语境词义","段落主旨","目的与语气","论证分析","综合阅读","英译汉"];
  const en=["True or False Statements","Vocabulary","Main Ideas","Purposes and Tones","Argument","Combined Reading","Translation"];
  const directions=[
    "Decide whether each statement is true or false according to your course book.",
    "Use context clues to choose the best meaning of each italicized word.",
    "Read the paragraph and choose the best answer to the question that follows.",
    "Choose the best answers about the writer’s purpose and tone.",
    "Read the argument carefully and choose the best answer to each question.",
    "Read the passage and choose the best answer to each question that follows.",
    "Translate the underlined sentence in each passage into Chinese."
  ];
  const values=[1,1.5,2,2.5,2.5,2,4];
  const papers={A:window.MOCK_A,B:window.MOCK_B,C:window.MOCK_C};
  for (const parts of Object.values(papers)) {
    let n=0;
    parts.forEach((groups,i)=>groups.forEach((g,j)=>{
      g.part=i; g.index=j;
      for (const item of g.items) {item.no=++n;item.part=i;}
    }));
  }
  const questions = p => papers[p].flat(1).flatMap(g=>g.items);
  const val = (f,k) => f[k]?.[2];
  const has = (f,n) => n<44 ? !!f["q"+n] : !!val(f,"q"+n)?.trim();
  const grades=[44,45,46,47,48];
  function scores(p,f) {
    const qs=questions(p);
    const done=qs.filter(q=>has(f,q.no)).length;
    const objective=qs.slice(0,43).reduce((a,q)=>a+(val(f,"q"+q.no)===q.answer?values[q.part]:0),0);
    const count=grades.filter(n=>f["g"+n]).length;
    const trans=grades.reduce((a,n)=>a+(val(f,"g"+n)||0),0);
    return {done,objective,trans,count,total:objective+trans};
  }
  let paper, attempt, current, reviewing, toastId;
  function toast(s){
    clearTimeout(toastId); $("notice").hidden=false; $("notice").textContent=s;
    toastId=setTimeout(()=>$("notice").hidden=true,2800);
  }
  window.setupProfile(toast);
  function status() {
    $("account").innerHTML=`<i class="bi bi-${store.user?"cloud-check":"cloud-arrow-up"}"></i><span>${store.user?"我的进度":"同步进度"}</span>`;
    document.querySelectorAll(".syncnote").forEach(e=>e.textContent=store.message);
  }
  const progress=(k,n)=>`<div class="mbar"><i style="width:${k*100/n}%"></i></div>`;
  const fields=()=>store.fields(paper,attempt);
  const save=patch=>store.change(paper,attempt,patch);
  const back=`<a class="back" href="#"><i class="bi bi-chevron-left"></i> 全部试卷</a>`;
  const art=`<svg class="cover" viewBox="0 0 310 162" aria-hidden="true">
    <g transform="rotate(-9 150 81)" stroke="#cce6a2" fill="none" stroke-width="1.7" stroke-linejoin="round">
    <path d="M42 34q61-13 109 14 51-26 116-9v102q-61-18-116 8-47-26-109-11Z" fill="#39634d"/>
    <path d="M51 26q58-12 100 17 46-28 107-13v103q-53-17-107 12-43-27-100-15Z" fill="#194634"/>
    <path d="M151 43v102M61 44q40-6 78 11M61 56q40-6 78 11M61 68q40-6 68 7M61 95q40-6 78 11M61 107q40-6 66 6M165 55q41-20 81-11M165 67q41-20 81-11M165 79q41-20 81-11M165 91q41-20 65-13" opacity=".75"/>
    <path fill="#d4eb9e" d="M213 26v74l11-11 10 6V26Z"/>
    </g><g stroke="#d8eca9" stroke-width="2"><path d="M25 18v18m-9-9h18m247 78v23m-11-11h23M71 5v10m-5-5h10"/></g></svg>`;
  function home() {
    app.innerHTML=`<div class="homepath"><span class="back">大学英语阅读进阶　/　模拟卷</span><span class="syncnote"></span></div>
      <section class="readhero mhero"><div><div class="smallcap">COLLEGE READING　 /　 FINAL PRACTICE</div><h1>期末模拟考试</h1>
      <p>每卷 48 题 · 100 分　不计时，手动交卷。<br>交卷后查看解析，对照参考译文完成翻译自评。</p></div>${art}</section>
      <div class="sectionhead"><h2>选择试卷</h2><span>四级至六级难度</span></div>
      <div class="papers">${Object.keys(papers).map(p=>{
        const history=store.list(p), last=history[0], f=last?.fields||{}, s=scores(p,f);
        const caption=!last?"尚未作答":!f.sent?"已答 "+s.done+" / 48":s.count<5?"翻译自评 "+s.count+" / 5":s.total+" / 100 分";
        const btn=!last?"开始答题":!f.sent?"继续答题":s.count<5?"继续自评":"查看成绩";
        return `<section class="paper p${p}"><div class="paperline"><div class="letter">${p}</div><span class="chip">${caption}</span></div>
          <h2>期末模拟卷 ${p}</h2><p>7 个部分 · 17 篇文章</p>
          ${progress(f.sent?48:s.done,48)}<a class="launch" href="#${p}/${last?.attempt||1}">${btn}<span>→</span></a>
          ${history.length>1?`<details><summary>往次成绩</summary>${history.slice(1).map(r=>`<a href="#${p}/${r.attempt}">第 ${r.attempt} 次 · ${scores(p,r.fields).total} 分</a>`).join("")}</details>`:""}</section>`;
      }).join("")}</div>
      <section class="outline"><h2>试卷结构</h2><div>${titles.map((t,i)=>{
        const n=papers.A[i].flatMap(g=>g.items).length;
        return `<div><small>PART ${i+1}</small><b>${t}</b><span>${n} 题 · ${n*values[i]} 分</span></div>`;
      }).join("")}</div></section>
      <p class="help">${store.user?"答卷会自动同步到当前账号。切换设备前请确认页面显示“已同步”。":"访客答卷仅保存在当前浏览器。需要换设备续答时，请先登录同一账号再开始。"}教材练习与模拟卷分别保存。</p>`;
  }
  function navigation() {
    const f=fields(), s=scores(paper,f);
    return `<div class="numbers"><div class="cardhead"><b>答题卡</b><span>${f.sent?"已交卷":"已答 "+s.done+" / 48"}</span></div>
      ${progress(f.sent?48:s.done,48)}
      ${papers[paper].map((groups,i)=>`<section><div class="partname"><b>Part ${i+1}</b> ${titles[i]}</div><div class="gridnums">${groups.flatMap(g=>g.items).map(q=>{
        const n=q.no, selected=val(f,"q"+n);
        const cls=!f.sent?(has(f,n)?"answered":""):n>43?(f["g"+n]?"answered":"waiting"):selected===q.answer?"correct":"incorrect";
        return `<button data-jump="${n}" class="${cls}" ${current===n?'aria-current="step"':""} aria-label="第 ${n} 题">${n}</button>`;
      }).join("")}</div></section>`).join("")}
      ${f.sent?'<small>绿色为答对或已评，红色为答错或未答。</small>':""}</div>`;
  }
  function openCard(){
    $("card").innerHTML=`<form method="dialog" class="closedialog"><button aria-label="关闭">×</button></form>${navigation()}`;
    $("card").showModal();
  }
  function toolbar(){
    const f=fields();
    return `<header class="examtools"><div>${back}<b>${paper} 卷<span> · 第 ${attempt} 次</span></b></div>
      <span class="syncnote"></span><button class="secondary menu" data-act="card">答题卡</button>
      <button class="primary" data-act="${f.sent?'report':'submit'}">${f.sent?'查看成绩':'交卷'}</button></header>`;
  }
  function passage(g){
    if (!g.body) return "";
    const number=g.part===4;
    const html=g.body.split("\n").map(line=>{
      let content=mark(line);
      if (number) content=content.split(/(?<=\.)\s+/).map((s,i)=>`<sup>${i+1}</sup>${s}`).join(" ");
      return `<p>${content}</p>`;
    }).join("");
    return `<article class="passage part${g.part+1}" lang="en">${html}</article>`;
  }
  function question(q) {
    const n=q.no, f=fields(), v=val(f,"q"+n), locked=!!f.sent;
    const badge=`<span class="qnum">${two(n)}</span>`;
    if(n>43) return `<section class="mquestion" id="q${n}">
      <h3>${badge}<label for="tr${n}">画线句翻译</label><small>4 分</small></h3>
      ${locked?`<div class="yours"><b>我的译文</b><p>${esc(v||"").trim()||"未作答"}</p></div>
        <div class="reason"><b>参考译文</b><p>${q.ref}</p><b>句子结构</b><p>${q.grammar}</p>
        <b>得分点 · 每项 1 分</b><ol>${q.rubric.map(r=>`<li>${r}</li>`).join("")}</ol></div>
        <div class="rating"><b>我的评分</b>${[0,1,2,3,4].map(g=>`<button data-grade="${g}" data-n="${n}" aria-pressed="${val(f,"g"+n)===g}">${g} 分</button>`).join("")}</div>`:
        `<textarea id="tr${n}" data-n="${n}" maxlength="4000" placeholder="在这里输入中文译文…">${esc(v)}</textarea>`}
      </section>`;
    const label=j=>q.part===0?["T","F"][j]:"ABCD"[j];
    return `<section class="mquestion" id="q${n}"><h3>${badge}<span lang="en">${mark(q.q)}</span></h3>
      <div class="options ${q.part===0?"tf":""}" role="group" aria-label="第 ${n} 题">
      ${q.options.map((o,i)=>`<button data-n="${n}" data-choice="${i}" lang="en" aria-pressed="${v===i}" ${locked?"disabled":""}
        class="${locked?(i===q.answer?"right":v===i?"wrong":""):""}"><b>${label(i)}</b><span>${o}</span></button>`).join("")}</div>
      ${locked?`<div class="reason ${v!==q.answer?'miss':''}"><b>${v===undefined?"未作答":v===q.answer?"回答正确":"你的选择 "+label(v)}　正确答案 ${label(q.answer)}</b><p>${q.why}</p></div>`:""}</section>`;
  }
  function viewer() {
    const parts=papers[paper], f=fields();
    // A page is a complete passage and its questions, or one of the two short-item sections.
    const pages=parts.flatMap((arr,i)=>i<2?[{part:i,body:"",items:arr.flatMap(g=>g.items)}]:arr);
    const index=pages.findIndex(g=>g.items.some(q=>q.no===current));
    const g=pages[index], i=g.part, prev=pages[index-1], next=pages[index+1];
    const strip=i<2?"":`<div class="switchpass">篇目 ${parts[i].map((p,k)=>`<button data-jump="${p.items[0].no}" aria-pressed="${k===g.index}">${k+1}</button>`).join("")}</div>`;
    app.innerHTML=toolbar()+`<div class="layout"><div class="column">
      <section class="parttitle"><div class="smallcap">PART ${i+1}　 /　 每题 ${values[i]} 分</div>
      <h1>${en[i]}</h1><p lang="en">${directions[i]}</p>${strip}</section>
      ${passage(g)}${g.items.map(question).join("")}
      <div class="paging"><button class="secondary" ${prev?`data-jump="${prev.items[0].no}"`:"disabled"}>‹ 上一页</button>
        <span>${index+1} / ${pages.length}</span>
        ${next?`<button class="primary" data-jump="${next.items[0].no}">下一页 ›</button>`:`<button class="primary" data-act="${f.sent?'report':'submit'}">${f.sent?'查看成绩':'交卷'}</button>`}</div></div>
        <div class="rail">${navigation()}</div></div>`;
  }
  function report(){
    const f=fields(),s=scores(paper,f),complete=s.count===5;
    const todo=grades.find(n=>!f["g"+n]);
    app.innerHTML=`<div class="homepath">${back}<span class="syncnote"></span></div>
      <section class="readhero results"><div><div class="smallcap">PAPER ${paper}　 /　 第 ${attempt} 次</div><h1>${complete?"本卷成绩":"已交卷，翻译待自评"}</h1>
      <p>客观题 ${s.objective} / 80 分　·　${complete?"翻译 "+s.trans+" / 20 分":"翻译已评 "+s.count+" / 5 题"}</p></div>
      <div class="score">${complete?s.total:s.objective} <small>/ ${complete?"100":"80 客观题"}</small></div></section>
      <div class="resultactions">${!complete?`<button class="primary" data-jump="${todo}">继续自评 · 第 ${todo} 题</button>`:""}<button class="secondary" data-jump="1">从头查看解析</button>
      ${complete && store.list(paper)[0].attempt===attempt && attempt<1000 ? `<a class="secondary" href="#${paper}/${attempt+1}">再做一次</a>`:""}</div>
      <div class="sectionhead"><h2>分项得分</h2><span>选择题号查看原题和解析</span></div>
      <div class="breakdown">${papers[paper].map((groups,i)=>{
        const qs=groups.flatMap(g=>g.items);
        const points=i===6?s.trans:qs.reduce((sum,q)=>sum+(val(f,"q"+q.no)===q.answer?values[i]:0),0);
        return `<div><b>${titles[i]}</b><div class="gridnums">${qs.map(q=>{
          const n=q.no,grade=val(f,"g"+n);
          const cls=n>43?(grade===undefined?"waiting":"correct"):val(f,"q"+n)===q.answer?"correct":"incorrect";
          return `<button data-jump="${n}" class="${cls}">${n}</button>`;
        }).join("")}</div><strong>${i===6&&!complete?"待自评":points+" / "+(qs.length*values[i])}</strong></div>`;
      }).join("")}</div><p class="help">绿色为答对或已自评，红色为答错或未作答，黄色为待自评。试卷采用原创材料，参照教材相应章节命题。</p>`;
  }
  function render(){
    if (!paper) home();
    else if (fields().sent && !reviewing) report();
    else viewer();
    status();
  }
  function refreshNav(){
    const rail=app.querySelector(".rail");
    if(rail) { const y=rail.scrollTop; rail.innerHTML=navigation(); rail.scrollTop=y; }
    if($("card").open) openCardContents();
  }
  function openCardContents(){
    $("card").querySelector(".numbers").outerHTML=navigation();
  }
  function go(n,focus=false){
    if ($("card").open) $("card").close();
    resumePending=false;
    current=n;
    reviewing=!!fields().sent;
    if(!reviewing) save({pos:n});
    render();
    window.scrollTo(0,0);
    const el=$("q"+n);
    if(el && focus && el!==app.querySelector(".mquestion")) el.scrollIntoView({block:"start"});
  }
  let resumePending=false;
  function route(){
    for(const id of ["confirm","card"]) if($(id).open) $(id).close();
    const match=/^#([ABC])\/([1-9]\d{0,3})$/.exec(location.hash);
    paper=match?.[1]; attempt=Number(match?.[2]||1);
    if (paper) {
      const records=store.list(paper);
      if(!records.some(r=>r.attempt===attempt) && (attempt!==((records[0]?.attempt||0)+1) ||
        (attempt>1 && scores(paper,records[0].fields).count!==5))) {
        paper=null; history.replaceState(null,"",location.pathname);
      }
    }
    reviewing=false;
    current=paper?(val(fields(),"pos")||1):1;
    resumePending=!!(paper && store.user && !fields().pos && !fields().sent);
    render(); window.scrollTo(0,0);
    if (paper && current>1 && !fields().sent && $("q"+current)!==app.querySelector(".mquestion")) $("q"+current)?.scrollIntoView();
  }
  function submit(){
    if (!paper || fields().sent) return;
    const d=$("confirm"),left=48-scores(paper,fields()).done;
    d.querySelector("p").textContent=(left?"还有 "+left+" 题未作答。":"48 题均已作答。")+"交卷后无法修改答案，可查看解析并为 5 道翻译题评分。";
    d.returnValue="";d.showModal();
  }
  $("confirm").addEventListener("close",e=>{
    if(e.target.returnValue!=="submit" || !paper || fields().sent) return;
    save({sent:true}); reviewing=false; render(); window.scrollTo(0,0);
    if(store.user) store.sync();
  });
  function click(e){
    const launch=e.target.closest("a.launch, .resultactions a");
    if (launch) {
      const [p,num]=launch.hash.slice(1).split("/");
      const row=store.fields(p,+num);
      if(!row.sent && !row.pos && (!store.user || store.message==="已同步" || +num>1))
        store.change(p,+num,{pos:1});
      return;
    }
    const b=e.target.closest("button");
    if(!b || b.disabled || !paper) return;
    const {act,choice,n,grade,jump}=b.dataset;
    if(jump) return go(Number(jump),!!b.closest(".numbers"));
    if(act==="submit") return submit();
    if(act==="report") {reviewing=false;render();window.scrollTo(0,0);return;}
    if(act==="card") return openCard();
    if(choice!==undefined && !fields().sent){
      current=Number(n);
      save({["q"+n]:Number(choice),pos:current});
    } else if(grade!==undefined && fields().sent){
      save({["g"+n]:Number(grade)});
    } else return;
    for (const btn of b.parentElement.querySelectorAll("button")) btn.setAttribute("aria-pressed",String(btn===b));
    refreshNav();
    if(grade!==undefined && scores(paper,fields()).count===5) toast("自评已完成，点击「查看成绩」查看总分");
  }
  app.addEventListener("click",click);
  $("card").addEventListener("click",click);
  app.addEventListener("input",e=>{
    const el=e.target;
    if(el.matches("textarea[data-n]") && !fields().sent){
      current=+el.dataset.n;
      save({["q"+current]:el.value,pos:current});refreshNav();
    }
  });
  window.addEventListener("hashchange",route);
  window.addEventListener("os-progress",e=>{
    status();
    if(e.detail==="account"){
      if (!$("profile").open && location.hash && store.user) route();
      else {history.replaceState(null,"",location.pathname);route();}
    }
    if(e.detail==="remote"){
      if(resumePending && paper && (fields().pos || fields().sent)) {
        resumePending=false;
        current=val(fields(),"pos")||1;
      }
      if ($("confirm").open && fields().sent) $("confirm").close();
      if(!paper) {render();return;}
      const el=document.activeElement;
      const typing=el?.matches("textarea") && !fields().sent;
      if(!typing) {
        const top=scrollY;
        render();window.scrollTo(0,top);
      } else refreshNav();
      if($("card").open) openCardContents();
    }
  });
  route();
})();
