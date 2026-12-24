'use strict';
const root = document.querySelector('#study');
const papers = window.BB_PYQ_TEXT_DATA;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {} } catch { return {} } };
function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)) }
    catch { document.getElementById('warning')?.remove(); document.body.insertAdjacentHTML('afterbegin','<div id="warning">Storage unavailable. Progress will only last this session.</div>') }
}
const profileKey = 'brightbridge-xat-v1';
const profile = read(profileKey);
const known = profile.known ||= {};
const historyKey = 'brightbridge-study-v1';
const attempts = read(historyKey);
const old = read('brightbridge-actual-pyq-v1');
const pyqs = Object.keys(papers).reverse().map(year => ({
    id:year, title:'XAT '+year+' · DM', paper:papers[year],
    items:Object.keys(papers[year].keys), minutes:50
}));
// Earlier full-paper mocks used 40 minutes and had no duration field.
for(const paper of pyqs){
    const active=attempts[paper.id+'-Mock'];
    if(active?.deadline && !active.finished && !active.minutes){
        active.deadline+=(paper.minutes-40)*60000;
        active.minutes=paper.minutes;
        write(historyKey,attempts);
    }
}
const caselets=pyqs.flatMap(d=>d.paper.cases.map((c,i)=>({
    id:d.id+'-'+i,title:d.id+' · '+c.title,paper:d.paper,items:c.nums.map(String),minutes:8,range:c.range
})));
const previousCases=read('brightbridge-caselet-exam-v1').runs||{};
for(const d of caselets){
    const prev=previousCases[d.id];
    if(!prev)continue;
    attempts[d.id+'-Caselets'] ||= {
        order:d.items,keys:d.paper.keys,picks:prev.picks,checked:{},flags:prev.review||{},
        visits:[],finished:prev.finished,index:prev.pos||0,deadline:prev.deadline,minutes:8
    };
}
const timed=()=>mode==='Mock'||mode==='Caselets';
const vocab = D.cats.map((title,i) => {
    const items = D.words.filter(w=>w.c===i).map(w=>w.id);
    return {id:'v'+i,title,items,minutes:Math.ceil(items.length/2)};
});
let subject = 'PYQs', mode = 'Practice', filter = 'All', search = '';
let deck, run, questions, index, visit, view, explanation = false;
const keyFor = d => d.id+'-'+mode;
const clock = ms => Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const btn = (label, action, value='', cls='', disabled=false) =>
    `<button type="button" class="${cls}" data-action="${action}" data-value="${esc(value)}" ${disabled?'disabled':''}>${label}</button>`;
const segment = (values,current,action) => `<div class="tabs">${values.map(v=>btn(v,action,v,v===current?'red':'')).join('')}</div>`;
function header(extra='') {
    return `<header><button class="brand" data-action="home"><span aria-hidden="true">✱</span> BrightBridge</button>
        ${extra}<div class="push"></div>${themePicker()}</header>`;
}
function status(d) {
    if(mode==="Learn"){const n=d.items.filter(k=>known[k]).length;return n===d.items.length?"Completed":n?"In progress":"New"}
    const a = attempts[keyFor(d)];
    if (a?.finished || (a?.deadline && a.deadline<=Date.now())) return 'Completed';
    if (a || (d.paper && Object.keys(old[d.id+'-'+(timed()?'exam':'practice')]?.picks||{}).length)) return 'In progress';
    return 'New';
}
function library() {
    view='library';
    scrollTo(0,0);
    if(subject==='Drills')return drills();
    if(subject==='Progress')return dashboard();
    const words=subject==='Vocab', decks=words?vocab:mode==='Caselets'?caselets:pyqs;
    root.innerHTML=header(subjects())+`
    <section class="intro box"><div class="hero-text"><small>${words?"02 / Word bank":"01 / Past papers"}</small>
    <h1>${words?'Vocabulary':'XAT Decision Making'}</h1>
    ${words?D.words.length+' words across '+decks.length+' topics · '+D.words.filter(w=>known[w.id]).length+' learned':
    decks.length+(mode==='Caselets'?' timed caselets · ':' past papers · ')+decks.reduce((n,d)=>n+d.items.length,0)+' questions with answer keys'}</div>
    ${segment(words?['Learn','Practice','Mock']:['Practice','Mock','Caselets'],mode,'mode')}</section>
    <section class="box library"><div class="filters">${['All','New','In progress','Completed'].map(f=>
    btn(`<strong>${decks.filter(d=>f==='All'||status(d)===f).length}</strong> ${f}`,'filter',f,filter===f?'red':'')).join('')}
    <div class="push"></div><input type="search" placeholder="${words?'Search words or topics':'Search by year'}" aria-label="Search library" value="${esc(search)}"></div>
    ${timed()?'<p>Once started, the timer continues even if you leave. Answers lock when time runs out.</p>':''}
    ${words?'<div class="filters">'+btn(attempts['quick-Practice']?.finished?'Mixed quiz results':attempts['quick-Practice']?'Resume mixed quiz':'Mixed quiz · 10 words','quick')+btn('Review missed words · '+missedWords().length,'missed','','',!missedWords().length)+'</div>':''}
    <div id="cards"></div></section>`;
    cards();
    scrollTo(0,0);
}
function cards() {
    const q=search.toLowerCase().trim(), learn=mode==='Learn';
    const matches=(subject==='Vocab'?vocab:mode==='Caselets'?caselets:pyqs).filter(d=>
        (filter==='All'||status(d)===filter) && (d.title.toLowerCase().includes(q)||(!d.paper&&d.items.some(id=>D.words[id].w.toLowerCase().includes(q)))));
    document.querySelector('#cards').innerHTML=matches.map((d,i)=>{
        const state=status(d), a=attempts[keyFor(d)];
        const count=d.items.filter(id=>known[id]).length;
        const done=learn?count:a?.finished?d.items.length:Object.keys(a?.picks||{}).length;
        const label=learn?'Study words':state==='Completed'?'View results':state==='New'?'Start':'Resume';
        return `<article class="deck" style="--delay:${Math.min(i,8)*35}ms">
        <div class="deck-top"><div><small>${d.range?'Caselet · Q'+esc(d.range):d.paper?'XAT · DM':'Topic '+(+d.id.slice(1)+1)}</small>
        <h3>${esc(d.paper&&!d.range?d.id:d.title)}</h3></div></div>
        <div class="meta">${d.items.length} ${learn?'words':'questions'}${d.paper&&!d.range?' · '+d.paper.cases.length+' caselets':''}
        · ${learn?count+' learned':timed()?d.minutes+' min' :'No time limit'}</div>
        <div class="push"></div>
        <div class="meter"><i style="width:${100*done/d.items.length}%"></i></div>
        <div class="deck-foot"><span>${a?.finished&&!learn?score(a).correct+' correct':state==='In progress'?done+' / '+d.items.length:state}</span>
        ${btn(label+' ↗','open',d.id,'red')}</div></article>`;
    }).join('')||'<p>No matches. Try another search or filter.</p>';
}
function row(label,value){return `<div class="row"><span>${label}</span><b>${value}</b></div>`}
function learn() {
    view='learn';
    root.innerHTML=header(btn('← Vocab','home'))+`<section class="box"><h1>${esc(deck.title)}</h1>
    <div class="filters"><input type="search" aria-label="Find word" placeholder="Find a word" value="${esc(search)}">
    <b id="count"></b><div class="push"></div>${btn('Flashcards','flash')}${btn('Practice topic →','quiz','','red')}</div><div id="cards"></div></section>`;
    wordCards();
}
function wordCards(){
    const items=deck.items.map(id=>D.words[id]);
    document.querySelector('#count').textContent=items.filter(w=>known[w.id]).length+' / '+items.length+' learned';
    document.querySelector('#cards').innerHTML=items.filter(w=>w.w.toLowerCase().includes(search.toLowerCase())).map(w=>
        `<article><small>${esc(w.sub)}</small><h3>${esc(w.w)}</h3><p>${esc(w.m)}</p><div class="push"></div>
        ${btn(known[w.id]?'✓ Learned':'Mark learned','known',w.id,known[w.id]?'good':'')}</article>`).join('')||'No matching words.';
}
function shuffle(arr) {
    for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}
    return arr;
}
function start(fresh=false) {
    if(mode==='Learn'){
        if(deck.title.toLowerCase().includes(search.toLowerCase())) search='';
        learn();scrollTo(0,0);return;
    }
    run=attempts[keyFor(deck)];
    if(!run||fresh){
        const prev=(!fresh&&old[deck.id+'-'+(timed()?'exam':'practice')])||{};
        const picks={...prev.picks};
        const order=deck.paper?deck.items:shuffle([...deck.items]).slice(0,deck.limit);
        const choices={}, keys={};
        for(const id of order){
            if(deck.paper){keys[id]=deck.paper.keys[id];continue}
            if(deck.kind==='case'){keys[id]='ABCDE'[D.stories[id].ans];continue}
            if(deck.kind==='theme'){
                const k=themeIndex(id);
                choices[id]=shuffle([k,...shuffle(themeNames.map((_,i)=>i).filter(i=>i!==k)).slice(0,3)]);
                keys[id]='ABCD'[choices[id].indexOf(k)];
                continue;
            }
            const wrong=shuffle(deck.items.filter(k=>D.words[k].m!==D.words[id].m)).slice(0,3);
            choices[id]=shuffle([...wrong,id]);
            keys[id]='ABCD'[choices[id].indexOf(id)];
        }
        run=attempts[keyFor(deck)]={order,choices,keys,picks,checked:{...prev.checked},flags:{},visits:prev.visits||[],finished:!!prev.finished,index:0};
        if(timed()){run.minutes=deck.minutes;run.deadline=Date.now()+run.minutes*60000;}
    }
    questions=run.order;
    // Paper IDs have been stored both as numbers and strings.
    const ids=new Map(questions.map(id=>[String(id),id]));
    run.visits=(run.visits||[]).filter(v=>ids.has(String(v.id))&&Number.isFinite(v.ms)&&v.ms>=0)
        .map(v=>({...v,id:ids.get(String(v.id))}));
    index=run.index;
    if(run.finished)results();
    else if(expired())finish();
    else enter(index);
}
const saveRun=()=>write(historyKey,attempts);
const expired=()=>timed()&&!run.finished&&Date.now()>=run.deadline;
// Save partial visits too, in case the browser closes before navigation.
function checkpoint(){
    if(!visit)return;
    visit.ms=Math.max(0,Math.min(Date.now(),run.deadline||Infinity)-visit.start);
    visit.answer=run.picks[visit.id];
    visit.flag=run.flags[visit.id];
    saveRun();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()});
setInterval(checkpoint,10000);
function leave(){
    if(!visit)return;
    checkpoint();
    visit=null;
}
let reviewSource='results';
function enter(i){
    if(view!=='question')reviewSource=view==='analysis'?'analysis':'results';
    leave();
    index=i;view='question';explanation=false;
    if(!run.finished){
        run.index=i;
        visit={id:questions[i],start:Date.now(),ms:0};
        run.visits.push(visit);saveRun();
    }
    question(true);root.querySelector(".content")?.classList.add("arrive");scrollTo(0,0);
}
function score(a){
    const answered=a.order.filter(k=>a.picks[k]);
    const correct=answered.filter(k=>a.picks[k]===a.keys[k]).length;
    return {answered:answered.length,correct,accuracy:answered.length?Math.round(100*correct/answered.length):0};
}
function finish(){
    leave();
    run.finished=true;
    if(!deck.paper){
        questions.forEach(recordAnswer);
        if(deck===mixed)progress.bossBest=Math.max(progress.bossBest||0,score(run).correct);
        storeProgress();
    }
    saveRun();results();
}
function state(id){
    if(!run.picks[id])return run.visits.some(v=>v.id===id)?'blank':'unseen';
    if(!run.finished&&!run.checked[id])return 'picked';
    return run.picks[id]===run.keys[id]?'good':'bad';
}
function timeChart(){
    const totals=new Map();
    for(const {id,ms} of run.visits){
        totals.set(id,(totals.get(id)||0)+ms);
    }
    const spent=[...totals.values()].reduce((sum,t)=>sum+t,0);
    const peak=Math.max(0,...totals.values());
    const step=([1,2,5,10,15,30,60,90,120,180,300,600,900].find(s=>s*4000>=peak)
        || Math.ceil(peak/240000)*60)*1000;
    const labels={good:'Correct',bad:'Incorrect',blank:'Skipped',unseen:'Unopened'};
    const missing=questions.filter(id=>run.picks[id]&&!totals.has(id)).length;
    const overview=questions.map((id,i)=>{
        const outcome=state(id);
        const label='Question '+number(id)+' · '+labels[outcome]+' · Your answer '+(run.picks[id]||'—')+' · Key '+run.keys[id];
        return `<button class="answer-tile ${outcome}" data-action="jump" data-value="${i}" aria-label="${esc(label)}" title="${esc(label)}">
            Q${number(id)}<strong>${esc(run.picks[id]||'—')} ${outcome==='good'?'✓':outcome==='bad'?'×':''}</strong></button>`;
    }).join('');
    const bars=questions.map((id,i)=>{
        const ms=totals.get(id), outcome=state(id);
        const time=ms===undefined?'—':ms>0&&ms<1000?'<1s':clock(ms);
        const title='Q'+number(id)+' · '+labels[outcome]+' · '+(ms===undefined?'No recorded time':time);
        return `<button class="time-bar" data-action="jump" data-value="${i}" title="${esc(title)}" aria-label="${esc(title)}"
            style="--size:${(ms||0)*100/(4*step)}%">
            <span class="duration">${esc(time)}</span>
            <span class="column ${outcome} ${ms===undefined?'missing':''}"></span>
            <span class="qid">Q${number(id)}</span></button>`;
    }).join('');
    const rows=questions.map((id,i)=>{
        const text=deck.paper?deck.paper.questions[id].prompt:deck.kind?drillQuestion(id).prompt:D.words[id].w;
        const ms=totals.get(id);
        return `<button data-outcome="${state(id)}" data-time="${ms??-1}" data-flag="${!!run.flags[id]}" class="review-row" data-action="jump" data-value="${i}">
            <b class="${state(id)}">Q${number(id)}${run.flags[id]?" ⚑":""}</b><span>${esc(text)}</span>
            <span>Your answer <b>${esc(run.picks[id]||'—')}</b> · Key <b>${esc(run.keys[id])}</b></span>
            <span>${ms===undefined?'No time saved':ms>0&&ms<1000?'&lt;1s':clock(ms)}</span></button>`;
    }).join('');
    return `<section class="box timing" style="--long-set: ${questions.length>30?'yes':'no'}"><h2><i>01</i> Answer sheet · ${questions.length} questions</h2>
        <p>Select a question to review your answer and the answer key.</p>
        <div class="answer-grid">${overview}</div>
        </section><section class="box timing" style="--long-set: ${questions.length>30?'yes':'no'}"><h2><i>02</i> Time per question</h2>
        ${missing?`<p class="time-note">Your answers are saved. Timing was unavailable for ${missing} answered question${missing===1?'':'s'}. A dash means no time was recorded.</p>`:''}
        <p>${clock(spent)} recorded · ${totals.size} of ${questions.length} questions timed${peak?' · Longest '+clock(peak)+' on Q'+number(questions.find(id=>totals.get(id)===peak)):''}</p>
        <div class="filters"><b class="good">Correct</b><b class="bad">Incorrect</b><b class="blank">Skipped</b>
        ${totals.size<questions.length?'<span>— No recorded time</span>':''}</div>
        ${totals.size?`<div class="plot">
        ${[0,1,2,3,4].map(i=>`<div class="tick" style="bottom:${25*i}%"><span>${clock(i*step)}</span></div>`).join('')}
        ${bars}</div>
        <small>Minutes : seconds · All visits combined · Select a question to review</small>`:''}</section>
        <section class="box" id="breakdown"><h2><i>03</i> Question breakdown</h2>
        <div class="filters breakdown-tools">
        ${segment(['All','Correct','Incorrect','Skipped','Flagged'],'All','narrow')}
        <div class="push"></div><select aria-label="Sort questions" id="sort-review"><option value="order">Question order</option><option value="slow">Longest first</option><option value="fast">Shortest first</option></select></div>
        <div id="review-rows">${rows}</div><p id="no-rows" hidden>No questions in this group.</p></section>`;
}
function number(id){return deck.paper?id:questions.indexOf(id)+1}
function tables(list=[]){
    return list.map(t=>`<div class="scroll"><table><caption>${esc(t.caption)}</caption>${t.rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</table></div>`).join('');
}
function question(newVisit=false){
    const id=questions[index], p=deck.kind==='theme'?undefined:deck.paper, sourcePaper=deck.paper, w=D.words[id];
    const openContext=root.querySelector(".context")?.open??true;
    const themeRange=deck.kind==='theme'?D.index[id]?.[1]:undefined;
    const c=sourcePaper?.cases.find(c=>deck.kind==='theme'?c.range===themeRange:c.nums.some(n=>String(n)===id));
    const q=p?p.questions[id]:deck.kind?drillQuestion(id):{
        prompt:'Which definition matches “'+w.w+'”?',
        options:Object.fromEntries(run.choices[id].map((k,i)=>['ABCD'[i],D.words[k].m])),
        explanation:w.w+' — '+w.m
    };
    const selected=run.picks[id], key=run.keys[id], locked=run.finished||run.checked[id];
    const visits=run.visits.filter(v=>v.id===id);
    const palette=questions.map((k,i)=>btn(number(k),'jump',i,state(k)+(i===index?' current':'')+(run.flags[k]?' flagged':''))).join('');
    const states={good:'Correct',bad:'Incorrect',blank:'Skipped',unseen:'Unopened',picked:'Answered'};
    const backLabel=reviewSource==='analysis'?'Full analysis':'Results';
    root.innerHTML=header(btn(run.finished?'← '+backLabel:'← Library',run.finished?reviewSource:'home')+
        `<b>${esc(deck.title)} · ${mode}</b>`+((timed()||mode==="Practice")&&!run.finished?'<strong id="timer" role="timer"></strong>':''))+`
    <section class="box exam"><div class="content">
    <div class="filters"><a class="mobile" href="#palette">Palette ↓</a><h2>Question ${number(id)}</h2>
    ${locked?`<b class="${state(id)}">${states[state(id)]}</b>`:''}
    ${run.finished?(run.flags[id]?'⚑ Marked for review':''):btn(run.flags[id]?'⚑ Marked for review':'⚐ Mark for review','flag','','flag')}
    </div>
    ${run.finished&&visits.length?`<details open><summary>${visits.length} visits · ${clock(visits.reduce((n,v)=>n+v.ms,0))}</summary>${visits.map((v,i)=>row('Visit '+(i+1)+' · '+clock(v.ms),(v.answer||'Left blank')+(v.flag?' · Flagged':''))).join('')}</details>`:''}
    ${c?`<details class="context" ${newVisit||openContext?"open":""}><summary>${esc(c.title)} · Q${esc(c.range)}</summary><p>${esc(c.context)}</p><pre>${esc(c.diagram)}</pre>${tables(c.tables)}
    ${c.nums.indexOf(+id)>0?'<details><summary>Earlier questions</summary>'+c.nums.slice(0,c.nums.indexOf(+id)).map(n=>'<p>'+esc(sourcePaper.questions[n].prompt)+'</p>').join('')+'</details>':''}</details>`:''}
    <h3>${esc(q.prompt)}</h3>
    ${Object.entries(q.options).map(([l,text])=>btn('<b>'+l+'</b> '+esc(text),'pick',l,'option '+(locked&&l===key?'good':selected===l?locked?'bad':'picked':''),locked)).join('')}
    ${locked?`<div class="answers"><div class="${selected===key?'good':'bad'}"><small>Your answer</small>${selected||'Skipped'}</div><div class="good"><small>Correct answer</small>${key}</div></div>
    ${btn(explanation?'Hide explanation':'View explanation →','explain','','red')}
    ${explanation?`<p>${esc(q.explanation||'Only the answer key is available for this question.')}</p>${tables(q.solutionTables)}<p>${esc(q.note)}</p>${p?'<small>'+esc(p.file)+' · Key page '+esc(p.keyPage||q.page||'—')+'</small>':''}`:''}
    ${!p&&!deck.kind?btn(known[id]?'✓ Learned':'Mark learned','known',id):''}`:
    btn('Clear','clear','','',!selected)+(!timed()?btn('Check answer','check','','red',!selected):'')}
    <div class="filters bottom">${btn('← Previous','jump',index-1,'',index===0)}<div class="push"></div>
    ${index<questions.length-1?btn('Next →','jump',index+1,'red'):btn(run.finished?backLabel:'Finish',run.finished?reviewSource:'submit','','red')}</div></div>
    <aside id="palette"><small>Question palette · ${questions.length}</small>
    <p>${Object.entries(states).map(([s,label])=>[questions.filter(k=>state(k)===s).length,label]).filter(([n])=>n).map(([n,l])=>n+' '+l).join(' · ')}</p>
    <div class="palette">${palette}</div><p>● Purple dot indicates a review flag</p>
    ${run.finished?btn('Back to '+backLabel.toLowerCase(),reviewSource):btn('Submit attempt','submit','','red')}</aside></section>`;
    tick();
}
function tick(){
    if(view!=='question'||run.finished)return;
    if(mode==='Practice'){
        if(!visit)return;
        let total=0, current=0;
        const now=Date.now();
        for(const v of run.visits){
            const ms=v===visit?Math.max(0,now-v.start):v.ms;
            total+=ms;
            if(v.id===visit.id)current+=ms;
        }
        document.querySelector('#timer').textContent='Total '+clock(total)+'  ·  Q'+number(visit.id)+' '+clock(current);
        return;
    }
    if(!timed())return;
    if(expired()){finish();return}
    document.querySelector('#timer').textContent=clock(run.deadline-Date.now()+999)+' left';
}
setInterval(tick,500);
window.addEventListener('pagehide',leave);
window.addEventListener('pageshow',e=>{if(e.persisted&&view==='question'&&!run.finished)enter(index)});
root.addEventListener('input',e=>{
    if(e.target.type!=='search')return;
    search=e.target.value;
    if(view==='learn')wordCards();else cards();
});
function filterReview(value){
    const rows=root.querySelectorAll('.review-row');
    let count=0;
    for(const row of rows){
        const {outcome,flag}=row.dataset;
        row.hidden=!({All:true,Correct:outcome==='good',Incorrect:outcome==='bad',Skipped:['blank','unseen'].includes(outcome),Flagged:flag==='true'})[value];
        if(!row.hidden)count++;
    }
    root.querySelector('#no-rows').hidden=!!count;
    for(const button of root.querySelectorAll('[data-action=narrow]')){
        const active=button.dataset.value===value;
        button.classList.toggle('red',active);
        button.setAttribute('aria-pressed',active);
    }
}
root.addEventListener('change',e=>{
    if(e.target.id!=='sort-review')return;
    const list=root.querySelector('#review-rows');
    const byTime=e.target.value;
    const rows=[...list.children].sort((a,b)=>{
        const x=+a.dataset.time,y=+b.dataset.time;
        if(byTime==='order'||x===y)return a.dataset.value-b.dataset.value;
        if(x<0||y<0)return x<0?1:-1;
        return byTime==='slow'?y-x:x-y;
    });
    list.append(...rows);
});
root.addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');
    if(!b)return;
    if(view==='question'&&expired()){finish();return}
    const {action,value}=b.dataset;
    const id=questions?.[index];
    switch(action){
        case 'narrow':filterReview(value);return;
        case 'focus':filterReview(value);root.querySelector('#breakdown').scrollIntoView();return;
        case 'home':leave();search='';filter='All';library();return;
        case 'subject':subject=value;mode=value==='Vocab'?'Learn':value==='Drills'?'Cases':'Practice';search='';filter='All';library();return;
        case 'mode':mode=value;filter='All';library();return;
        case 'filter':filter=value;library();return;
        case 'open':deck=[...pyqs,...caselets,...vocab,...drillSets].find(d=>d.id===value);start();return;
        case 'quick':deck=quick;mode='Practice';start();return;
        case 'quiz':mode='Practice';start();return;
        case 'known':
            known[value]=!known[value];if(known[value])delete progress.missed[value];storeProgress();
            if(view==='learn'){wordCards();return}break;
        case 'analysis':fullAnalysis();return;
        case 'chart':
            for(const button of root.querySelectorAll('[data-action=chart]'))button.classList.toggle('red',button===b);
            root.querySelector('#distribution').innerHTML=analysisChart(value);return;
        case 'jump':if(+value!==index||view!=='question')enter(+value);else scrollTo(0,0);return;
        case 'results':results();return;
        case 'review':enter(Math.max(0,questions.findIndex(k=>state(k)==='bad')));explanation=true;question();document.querySelector('.answers')?.scrollIntoView();return;
        case 'retake':if(confirm('Replace this result and start again?'))start(true);return;
        case 'flag':run.flags[id]=!run.flags[id];break;
        case 'pick':run.picks[id]=value;break;
        case 'clear':delete run.picks[id];break;
        case 'check':run.checked[id]=true;recordAnswer(id);storeProgress();break;
        case 'explain':explanation=!explanation;break;
        case 'submit':if(confirm('Submit '+score(run).answered+' of '+questions.length+' answered questions and see results?'))finish();return;
        default:return activity(action,value);
    }
    if(visit)checkpoint();
    question();
});
document.addEventListener('keydown',e=>{
    if(view!=='question'||e.target.matches('select,input')||e.altKey||e.ctrlKey||e.metaKey)return;
    const next=index+({ArrowRight:1,ArrowLeft:-1,ArrowDown:5,ArrowUp:-5}[e.key]??NaN);
    if(next>=0&&next<questions.length){e.preventDefault();enter(next)}
});
