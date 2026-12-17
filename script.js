(() => {
'use strict';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PIECES = {
  w:{p:'M50 12c-8 0-13 6-13 13 0 5 3 9 7 11-2 5-7 9-14 12l-4 23h48l-4-23c-7-3-12-7-14-12 4-2 7-6 7-11 0-7-5-13-13-13z',r:'M24 18h52v10H24z M29 28h42l-5 40H34z M21 68h58v12H21z M27 12h10v8H27z M45 12h10v8H45z M63 12h10v8H63z',n:'M25 72h50v9H25z M30 65l5-25 16-25 20 12-10 15 9 23z M47 29l8-7 9 7-8 7z',b:'M50 10c-12 0-18 10-13 20l9 12-14 24h36L54 42l9-12c5-10-1-20-13-20z M24 66h52v14H24z',q:'M22 25l12 10 16-23 16 23 12-10-7 42H29z M24 68h52v12H24z',k:'M45 8h10v12h12v9H55v10H45V29H33v-9h12z M30 40h40l7 28H23z M20 68h60v12H20z'},
  b:{p:'M50 12c-8 0-13 6-13 13 0 5 3 9 7 11-2 5-7 9-14 12l-4 23h48l-4-23c-7-3-12-7-14-12 4-2 7-6 7-11 0-7-5-13-13-13z',r:'M24 18h52v10H24z M29 28h42l-5 40H34z M21 68h58v12H21z M27 12h10v8H27z M45 12h10v8H45z M63 12h10v8H63z',n:'M25 72h50v9H25z M30 65l5-25 16-25 20 12-10 15 9 23z M47 29l8-7 9 7-8 7z',b:'M50 10c-12 0-18 10-13 20l9 12-14 24h36L54 42l9-12c5-10-1-20-13-20z M24 66h52v14H24z',q:'M22 25l12 10 16-23 16 23 12-10-7 42H29z M24 68h52v12H24z',k:'M45 8h10v12h12v9H55v10H45V29H33v-9h12z M30 40h40l7 28H23z M20 68h60v12H20z'}
};
const MINIMAL = {
 p:'M50 13a12 12 0 1 0 0 24 12 12 0 0 0 0-24z M39 39h22l7 29H32z M25 68h50v10H25z',
 r:'M25 16h50v12H25z M31 28h38v39H31z M23 67h54v12H23z M29 9h9v9h-9z M46 9h9v9h-9z M63 9h9v9h-9z',
 n:'M25 70h50v9H25z M30 66 35 40 56 15 75 29 60 43 67 66z M48 30l9-8 9 8-9 7z',
 b:'M50 10 65 28 57 42 73 66H27l16-24-8-14z M24 66h52v13H24z',
 q:'M23 23 36 34 50 12 64 34 77 23 69 67H31z M24 67h52v12H24z',
 k:'M45 8h10v13h13v9H55v12H45V30H32v-9h13z M29 42h42l8 25H21z M20 67h60v12H20z'
};
const names={p:'пешка',r:'ладья',n:'конь',b:'слон',q:'ферзь',k:'король'};
const values={p:100,n:320,b:330,r:500,q:900,k:20000};
const levels={1:{depth:1,noise:180},2:{depth:2,noise:75},3:{depth:3,noise:25},4:{depth:3,noise:5},5:{depth:4,noise:0}};
let chess, selected=null, legal=[], orientation='w', mode='bot', human='w', busy=false, lastMove=null, moveGrades=[], engine=null, engineReady=false, pendingPromotion=null, reviewIndex=0, reviewTimer=null;
const boardEl=$('#chessBoard'), overlay=$('#gameOverlay'), toastEl=$('#toast');
const squareName=(r,c)=>'abcdefgh'[c]+(8-r);
function svgPiece(color,type){
  const paths= ( $('#pieceSelect')?.value==='minimal' ? MINIMAL : PIECES[color] );
  const d= $('#pieceSelect')?.value==='minimal' ? MINIMAL[type] : paths[type];
  const fill=color==='w'?'url(#ivory)':'url(#obsidian)', stroke=color==='w'?'#77736d':'#090b10';
  return `<svg viewBox="0 0 100 90" aria-hidden="true"><defs><linearGradient id="ivory" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffdf5"/><stop offset="1" stop-color="#c9c4b8"/></linearGradient><linearGradient id="obsidian" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#687181"/><stop offset="1" stop-color="#171c26"/></linearGradient></defs><path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
}
function boardSquares(){
  boardEl.innerHTML='';
  const rows=orientation==='w'?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
  const cols=orientation==='w'?[0,1,2,3,4,5,6,7]:[7,6,5,4,3,2,1,0];
  rows.forEach((r,ri)=>cols.forEach((c,ci)=>{
    const sq=squareName(r,c), piece=chess.get(sq), el=document.createElement('div');
    el.className='square '+((r+c)%2===0?'light':'dark');el.dataset.square=sq;el.setAttribute('role','gridcell');el.setAttribute('aria-label',`${sq}${piece?`, ${piece.color==='w'?'белая':'чёрная'} ${names[piece.type]}`:''}`);
    if(lastMove&&(lastMove.from===sq||lastMove.to===sq))el.classList.add('last-move');
    if(selected===sq)el.classList.add('selected');
    if(legal.some(m=>m.to===sq)){el.classList.add('legal');if(piece)el.classList.add('capture');}
    if(piece&&piece.type==='k'&&piece.color===chess.turn()&&chess.in_check())el.classList.add('check');
    if(piece){const p=document.createElement('div');p.className='piece '+(piece.color==='w'?'white':'black');p.innerHTML=svgPiece(piece.color,piece.type);p.draggable=true;p.dataset.from=sq;p.addEventListener('dragstart',e=>{if(!canMove(piece.color)){e.preventDefault();return;}e.dataTransfer.setData('text/plain',sq);selected=sq;legal=chess.moves({square:sq,verbose:true});p.classList.add('dragging');renderBoard();});p.addEventListener('dragend',()=>p.classList.remove('dragging'));el.appendChild(p);}
    el.addEventListener('click',()=>onSquare(sq));
    el.addEventListener('dragover',e=>e.preventDefault());
    el.addEventListener('drop',e=>{e.preventDefault();const from=e.dataTransfer.getData('text/plain');if(from)tryMove(from,sq);});
    el.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();moveFocus(sq,e.key);}if(e.key==='Enter'||e.key===' '){e.preventDefault();onSquare(sq);}});
    boardEl.appendChild(el);
  }));
  $('#filesTop').textContent=orientation==='w'?'a b c d e f g h':'h g f e d c b a';
  $('#filesBottom').textContent=$('#filesTop').textContent;
}
function renderBoard(){boardSquares();renderMoves();updateEval();}
function canMove(color){return !busy&&(mode==='local'||color===human)&&!chess.game_over();}
function onSquare(sq){
  const p=chess.get(sq);
  if(selected&&legal.some(m=>m.to===sq)){tryMove(selected,sq);return;}
  if(p&&canMove(p.color)){selected=sq;legal=chess.moves({square:sq,verbose:true});}
  else{selected=null;legal=[];}
  renderBoard();
}
function moveFocus(sq,key){
  const el=$(`[data-square="${sq}"]`);if(!el)return;
  const r=Number(sq[1]),c='abcdefgh'.indexOf(sq[0]);let nr=r,nc=c;
  if(key==='ArrowUp')nr++;if(key==='ArrowDown')nr--;if(key==='ArrowLeft')nc--;if(key==='ArrowRight')nc++;
  if(nr>=1&&nr<=8&&nc>=0&&nc<8){const target=$(`[data-square="${'abcdefgh'[nc]+nr}"]`);target?.focus();}
}
function tryMove(from,to,promotion){
  const piece=chess.get(from);if(!piece||!canMove(piece.color))return;
  const moves=chess.moves({square:from,verbose:true}).filter(m=>m.to===to);if(!moves.length)return;
  if(moves.some(m=>m.flags.includes('p'))&&!promotion){showPromotion(from,to,piece.color);return;}
  const before=materialEval(chess), mover=piece.color;
  let result;try{result=chess.move({from,to,promotion:promotion||'q'});}catch(e){result=null;}
  if(!result)return;
  lastMove={from,to};selected=null;legal=[];const after=materialEval(chess);
  if(mover===human||mode==='local'){const loss=Math.max(0, mover==='w'?before-after:after-before);moveGrades.push(classify(loss,result));}
  renderBoard();$('#gameMessage').textContent=`${result.san} — ${names[result.piece]||'ход'}`;
  $('#lastGrade').innerHTML=`<span>${gradeIcon(moveGrades.at(-1)?.kind)}</span> ${moveGrades.at(-1)?.label||'Ход выполнен'}`;
  updateStatus();
  if(chess.game_over()){finishGame();return;}
  if(mode==='bot'&&chess.turn()!==human)setTimeout(botMove,260);
}
function showPromotion(from,to,color){
  pendingPromotion={from,to};const box=$('#promotionChoices');box.innerHTML='';
  ['q','r','b','n'].forEach(t=>{const b=document.createElement('button');b.innerHTML=svgPiece(color,t);b.setAttribute('aria-label',names[t]);b.addEventListener('click',()=>{$('#promotionOverlay').classList.remove('open');$('#promotionOverlay').setAttribute('aria-hidden','true');tryMove(from,to,t);});box.appendChild(b);});
  $('#promotionOverlay').classList.add('open');$('#promotionOverlay').setAttribute('aria-hidden','false');
}
function materialEval(game){let score=0;const b=game.board();for(const row of b)for(const p of row)if(p)score+=(p.color==='w'?1:-1)*values[p.type];return score;}
function classify(loss,move){
  // В полноценном Stockfish-анализе классификация сравнивает оценки до и после хода.
  // Локальный fallback честно оценивает материальный баланс; без движка не обещает распознавание тактики.
  if(move.san.includes('#'))return {kind:'brilliant',label:'Блестящий ход: матовая атака завершает партию'};
  if(move.flags.includes('p'))return {kind:'great',label:'Отличный ход: пешка превратилась в новую фигуру'};
  if(loss<30)return {kind:'good',label:'Хороший ход: материальный баланс сохранён'};
  if(loss<80)return {kind:'inaccuracy',label:`Неточность: материальный баланс изменился на ${Math.round(loss)} сп`};
  if(loss<200)return {kind:'mistake',label:`Ошибка: потеряно около ${Math.round(loss)} сп`};
  return {kind:'blunder',label:`Зевок: потеряно около ${Math.round(loss)} сп`};
}
function gradeIcon(k){return ({brilliant:'✦',great:'◆',good:'✓',inaccuracy:'△',mistake:'!',blunder:'×'})[k]||'◇';}
function renderMoves(){
  const history=chess.history(), el=$('#moveList');if(!history.length){el.innerHTML='<span class="empty-moves">Здесь появятся твои ходы</span>';return;}
  el.innerHTML='';for(let i=0;i<history.length;i+=2){const n=document.createElement('span');n.className='move-number';n.textContent=`${i/2+1}.`;const w=document.createElement('span');w.className='move-san'+(i%2===0?' player-move':'');w.textContent=history[i];el.append(n,w);if(history[i+1]){const b=document.createElement('span');b.className='move-san';b.textContent=history[i+1];el.append(b);}else{const blank=document.createElement('span');el.append(blank);}}
  el.scrollTop=el.scrollHeight;
}
function updateEval(){
  const score=materialEval(chess)/100*(human==='w'?1:-1);const clamped=Math.max(-8,Math.min(8,score));$('#evalNumber').textContent=(clamped>0?'+':'')+clamped.toFixed(1);$('#evalFill').style.height=`${50+clamped/16*100}%`;
}
function updateStatus(){
  $('#playerStatus').textContent=chess.turn()===human?'Твой ход':'Ход соперника';
  $('#opponentStatus').textContent=chess.turn()!==human?'Думает…':'Ожидает твоего хода';
}
function finishGame(){
  const msg=chess.in_checkmate()?(chess.turn()===human?'Мат. Победил соперник.':'Мат! Ты выиграл партию.') : chess.in_stalemate()?'Пат — ничья.': 'Партия завершена вничью.';
  $('#gameMessage').textContent=msg;$('#opponentStatus').textContent='Партия завершена';$('#playerStatus').textContent='Партия завершена';showToast(msg);
}
function botMove(){
  if(!chess||chess.game_over()||mode!=='bot'||chess.turn()===human)return;
  busy=true;$('#opponentStatus').textContent='Выбирает ход…';
  setTimeout(()=>{
    const level=levels[Number($('#levelSelect').value)]||levels[3];const move=searchBestMove(chess,level.depth,level.noise);
    if(move){chess.move(move);lastMove={from:move.from,to:move.to};}
    busy=false;selected=null;legal=[];renderBoard();updateStatus();if(chess.game_over())finishGame();
  },120);
}
function searchBestMove(game,depth,noise){
  const moves=game.moves({verbose:true});if(!moves.length)return null;
  let best=[],bestScore=game.turn()==='w'?-Infinity:Infinity;
  for(const m of moves){game.move(m);const score=minimax(game,depth-1,-Infinity,Infinity);game.undo();const adjusted=score+(Math.random()-.5)*noise;
    if((game.turn()==='w'&&adjusted>bestScore)||(game.turn()==='b'&&adjusted<bestScore)){bestScore=adjusted;best=[m];}else if(Math.abs(adjusted-bestScore)<1)best.push(m);}
  return best[Math.floor(Math.random()*best.length)];
}
function minimax(game,depth,alpha,beta){
  if(depth===0||game.game_over())return evaluate(game);
  const moves=game.moves({verbose:true});const max=game.turn()==='w';let best=max?-Infinity:Infinity;
  for(const m of moves){game.move(m);const v=minimax(game,depth-1,alpha,beta);game.undo();best=max?Math.max(best,v):Math.min(best,v);if(max)alpha=Math.max(alpha,best);else beta=Math.min(beta,best);if(beta<=alpha)break;}
  return best;
}
function evaluate(game){
  if(game.in_checkmate())return game.turn()==='w'?-99999:99999;
  let score=materialEval(game);const b=game.board();
  // Небольшой позиционный бонус за развитие фигур и центральные поля.
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=b[r][c];if(!p)continue;const center=3.5-(Math.abs(3.5-r)+Math.abs(3.5-c))/2;const sign=p.color==='w'?1:-1;if(['n','b'].includes(p.type))score+=sign*center*8;if(p.type==='p')score+=sign*(p.color==='w'?(6-r):(r-1))*3;}
  return score;
}
function newGame(){
  mode=$('#modeSelect').value;human=$('#sideSelect').value;orientation=human;chess=new Chess();selected=null;legal=[];lastMove=null;moveGrades=[];busy=false;
  $('#opponentName').textContent=mode==='bot'?'Vantage Bot':'Второй игрок';$('#botRating').textContent=mode==='bot'?['—','800','1200','1600','2000','2400'][Number($('#levelSelect').value)]:'LOCAL';
  $('#lastGrade').innerHTML='<span>◇</span> Ожидаем первый ход';$('#bestMove').textContent='Сделай ход, чтобы увидеть анализ.';$('#gameMessage').textContent='Партия готова к началу.';
  renderBoard();updateStatus();if(mode==='bot'&&human==='b')setTimeout(botMove,300);
}
function undo(){
  if(!chess||!chess.history().length)return;
  chess.undo();if(mode==='bot'&&chess.history().length)chess.undo();lastMove=null;moveGrades.pop();selected=null;legal=[];renderBoard();updateStatus();$('#gameMessage').textContent='Последний ход отменён.';
}
function hint(){
  if(!chess)return;const best=searchBestMove(chess,Math.min(3,levels[Number($('#levelSelect').value)].depth),0);
  if(!best){showToast('Нет доступных ходов.');return;}
  selected=best.from;legal=chess.moves({square:best.from,verbose:true});renderBoard();
  $(`[data-square="${best.from}"]`)?.classList.add('selected');$(`[data-square="${best.to}"]`)?.classList.add('legal');
  $('#bestMove').textContent=`Лучший ход по локальному поиску: ${best.from} → ${best.to}`;showToast(`Подсказка: ${best.from} — ${best.to}`);
}
function openGame(){overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');document.body.classList.add('locked');newGame();$('#closeGame').focus();}
function closeGame(){overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');document.body.classList.remove('locked');}
function showToast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(showToast.t);showToast.t=setTimeout(()=>toastEl.classList.remove('show'),2400);}
function setupTheme(){
  const saved=localStorage.getItem('vantage-theme');const theme=saved|| (matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
  document.documentElement.dataset.theme=theme;$('#themeToggle').textContent=theme==='dark'?'☼':'☾';
  $('#themeToggle').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;localStorage.setItem('vantage-theme',next);$('#themeToggle').textContent=next==='dark'?'☼':'☾';});
}
function setupLanding(){
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');observer.unobserve(e.target);}}),{threshold:.12});
  $$('.reveal').forEach(el=>observer.observe(el));
  const counterObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){const el=e.target,target=Number(el.dataset.count);let start=0;const duration=850;const tick=t=>{start=Math.min(target,start+Math.max(1,target/24));el.textContent=Math.floor(start);if(start<target)requestAnimationFrame(tick);};requestAnimationFrame(tick);counterObserver.unobserve(el);}}));
  $$('[data-count]').forEach(el=>counterObserver.observe(el));
  addEventListener('scroll',()=>{const max=document.documentElement.scrollHeight-innerHeight;$('#readProgress').style.width=(max>0?scrollY/max*100:0)+'%';$('#backTop').classList.toggle('visible',scrollY>500);},{passive:true});
  $('#backTop').addEventListener('click',()=>scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'}));
  $('#menuToggle').addEventListener('click',()=>{const open=$('#mainNav').classList.toggle('open');$('#menuToggle').setAttribute('aria-expanded',String(open));});
  $$('#mainNav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
  $$('#mainNav a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const target=$(a.getAttribute('href'));if(target){e.preventDefault();target.scrollIntoView({behavior:reduceMotion?'auto':'smooth'});}}));
  const cards=$$('.review-card');function setReview(i){reviewIndex=(i+cards.length)%cards.length;cards.forEach((c,j)=>c.style.display=j===reviewIndex?'block':'none');$('#reviewDots').textContent=`0${reviewIndex+1} / 0${cards.length}`;}
  $('#reviewPrev').addEventListener('click',()=>setReview(reviewIndex-1));$('#reviewNext').addEventListener('click',()=>setReview(reviewIndex+1));setReview(0);
  reviewTimer=setInterval(()=>setReview(reviewIndex+1),6000);
}
function initEngine(){
  // Stockfish — необязательная попытка подключения. Если CDN/Worker недоступен,
  // приложение продолжает играть на встроенном minimax с альфа-бета отсечением.
  try{
    const workerCode=`importScripts('https://cdn.jsdelivr.net/npm/stockfish@16.0.0/stockfish.js');`;
    const blob=new Blob([workerCode],{type:'text/javascript'});engine=new Worker(URL.createObjectURL(blob));
    engine.onmessage=e=>{if(String(e.data).includes('uciok')){engineReady=true;$('#engineStatus').textContent='Stockfish подключён';}};
    engine.onerror=()=>{engineReady=false;$('#engineStatus').textContent='Локальный анализ';};
    engine.postMessage('uci');
    setTimeout(()=>{if(!engineReady)$('#engineStatus').textContent='Локальный анализ';},2500);
  }catch(e){$('#engineStatus').textContent='Локальный анализ';}
}
function bindGame(){
  $$('[data-open-game]').forEach(b=>b.addEventListener('click',openGame));
  $('#closeGame').addEventListener('click',closeGame);
  $('#newGameBtn').addEventListener('click',newGame);
  $('#undoBtn').addEventListener('click',undo);
  $('#hintBtn').addEventListener('click',hint);
  $('#flipBtn').addEventListener('click',()=>{orientation=orientation==='w'?'b':'w';renderBoard();});
  $('#modeSelect').addEventListener('change',()=>{$('#sideSelect').disabled=$('#modeSelect').value==='local';});
  $('#pieceSelect').addEventListener('change',renderBoard);
  $('#copyPgn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(chess.pgn());showToast('PGN скопирован.');}catch(e){showToast('Не удалось скопировать PGN.');}});
  addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#promotionOverlay').classList.contains('open')){$('#promotionOverlay').classList.remove('open');}else closeGame();}});
}
function boot(){
  if(typeof Chess==='undefined'){boardEl.innerHTML='<p style="color:var(--text);padding:20px">Не удалось загрузить библиотеку правил chess.js. Проверь подключение к интернету и обнови страницу.</p>';return;}
  setupTheme();setupLanding();bindGame();initEngine();newGame();
}
document.addEventListener('DOMContentLoaded',boot);
})();