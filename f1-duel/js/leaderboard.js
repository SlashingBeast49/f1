(() => {
  const body = document.getElementById("standings-body");
  if (!body) return;
  const $ = id => document.getElementById(id);
  let championship = { players: [], races: [] };
  const victoryAudio = window.F1Sound
    ? window.F1Sound.create("../sounds/scratchonix-victory-chime-366449.mp3.mpeg", { loop: false, volume: 0.85 })
    : null;

  if (window.F1Sound) {
    window.F1Sound.initToggleButtons(() => {
      if (victoryAudio) {
        victoryAudio.currentTime = 0;
        window.F1Sound.playWithUnlock(victoryAudio);
      }
    });
    if (victoryAudio) {
      window.F1Sound.playWithUnlock(victoryAudio);
    }
  }
  const fmt = ms => ms == null ? "—" : `${String(Math.floor(ms/60000)).padStart(2,"0")}:${String(Math.floor(ms/1000)%60).padStart(2,"0")}.${String(Math.floor(ms%1000)).padStart(3,"0")}`;
  const safeDate = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? "Unknown date" : d.toLocaleString(undefined,{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}); };
  function render() {
    const { players, races } = championship;
    $("kpi-races").textContent = races.length;
    const leader = [...players].sort((a,b)=>b.wins-a.wins || (a.bestLap??Infinity)-(b.bestLap??Infinity))[0];
    $("kpi-leader").textContent = leader ? leader.name : "—";
    $("kpi-wins").textContent = leader ? `${leader.wins} ${leader.wins===1?"WIN":"WINS"}` : "NO WINS YET";
    const allLaps = races.flatMap(r => [...(r.player1Laps||[]),...(r.player2Laps||[])]);
    const fastest = allLaps.length ? Math.min(...allLaps) : null;
    const fastestRace = fastest == null ? null : races.find(r => [...r.player1Laps,...r.player2Laps].includes(fastest));
    const fastestName = fastestRace ? (fastestRace.player1Laps.includes(fastest) ? fastestRace.player1 : fastestRace.player2) : "";
    $("kpi-fastest").textContent = fmt(fastest);
    $("kpi-fastest-player").textContent = fastest == null ? "NO LAP DATA" : fastestName.toUpperCase();
    $("kpi-average").textContent = allLaps.length ? fmt(allLaps.reduce((a,b)=>a+b,0)/allLaps.length) : "—";
    renderStandings(); renderHistory();
  }
  function renderStandings() {
    const query = $("player-search").value.trim().toLocaleLowerCase();
    const sort = $("sort-select").value;
    const sorters = {
      wins:(a,b)=>b.wins-a.wins || (a.bestLap??Infinity)-(b.bestLap??Infinity),
      fastest:(a,b)=>(a.bestLap??Infinity)-(b.bestLap??Infinity) || b.wins-a.wins,
      average:(a,b)=>(a.averageLap??Infinity)-(b.averageLap??Infinity) || b.wins-a.wins
    };
    const list = championship.players.filter(p=>p.name.toLocaleLowerCase().includes(query)).sort(sorters[sort]);
    body.innerHTML = "";
    if (!list.length) { body.innerHTML = `<tr><td colspan="6" class="empty-cell">${championship.players.length ? "No drivers match that search." : "No standings yet. Complete a race to score the first win."}</td></tr>`; }
    list.forEach((p,i)=>{
      const tr=document.createElement("tr"); if(i===0 && !query) tr.className="leader-row";
      const values=[String(i+1).padStart(2,"0"),p.name,p.wins,p.races,fmt(p.bestLap),fmt(p.averageLap)];
      values.forEach((v,j)=>{const td=document.createElement("td");td.textContent=v;if(j===0)td.className="rank-number";if(j===1)td.className="driver-name";tr.appendChild(td);});
      body.appendChild(tr);
    });
    $("standings-count").textContent=`${list.length} DRIVER${list.length===1?"":"S"} CLASSIFIED`;
  }
  function renderHistory() {
    $("history-count").textContent=`${championship.races.length} RACES`;
    const host=$("race-history");host.innerHTML="";
    if(!championship.races.length){host.innerHTML='<p class="empty-cell">No races recorded yet. Start the first duel.</p>';return;}
    championship.races.forEach(r=>{
      const card=document.createElement("article");card.className="history-card";
      const title=document.createElement("div");
      const heading=document.createElement("div");heading.className="history-race-title";heading.textContent=`${r.player1} vs ${r.player2}`;
      const date=document.createElement("div");date.className="history-date";date.textContent=safeDate(r.timestamp||r.date);
      title.append(heading,date);
      const winner=document.createElement("div");winner.className="history-winner";
      const label=document.createElement("span");label.textContent="CLASSIFICATION";
      const result=document.createElement("div");result.textContent=`🥇 ${r.firstPlace}  ·  🥈 ${r.secondPlace}`;
      winner.append(label,result);
      const times=document.createElement("div");times.className="history-times";
      const p1=document.createElement("span");p1.textContent=`${r.player1}: ${(r.player1Laps||[]).map(fmt).join(" / ")}`;
      const p2=document.createElement("span");p2.textContent=`${r.player2}: ${(r.player2Laps||[]).map(fmt).join(" / ")}`;
      const total=document.createElement("span");total.textContent=`DUEL CLOCK: ${fmt(r.totalTime)}`;
      times.append(p1,p2,total);card.append(title,winner,times);host.appendChild(card);
    });
  }
  $("player-search").addEventListener("input",renderStandings);
  $("sort-select").addEventListener("change",renderStandings);
  $("export-json").addEventListener("click",()=>{
    const payload={app:"F1 DUEL",version:1,exportedAt:new Date().toISOString(),races:championship.races};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`f1-duel-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);
    $("tool-message").textContent="Championship backup exported.";
  });
  $("import-json").addEventListener("change",async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      if(!data || !Array.isArray(data.races)) throw new Error("This file does not contain a valid races array.");
      const races=data.races.map(F1Database.normalizeRace);
      if(!confirm(`Import ${races.length} races? This replaces the current local championship.`)) return;
      await F1Database.replaceAll(races);await load();$("tool-message").textContent=`Imported ${races.length} races and rebuilt driver stats.`;
    }catch(err){$("tool-message").textContent=`Import failed: ${err.message}`;}
    finally{e.target.value="";}
  });
  async function load(){championship=await F1Database.getChampionship();render();}
  load().catch(err=>{$("tool-message").textContent=`Database error: ${err.message}`;body.innerHTML='<tr><td colspan="6" class="empty-cell">Unable to load local championship data.</td></tr>';});
})();