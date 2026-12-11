(() => {
  "use strict";
  const p = globalThis.NEXORA;
  const root = document.querySelector("#app");
  const panel = document.body.dataset.view === "panel";
  const pageId = document.body.dataset.page;
  const base = panel || pageId ? "../" : "./";
  const labels = {appointments:"Agendamento", orders:"Pedido", quotes:"Orçamento", services:"Solicitação de serviço"};
  const messageKeys = {appointments:"Agendamento", orders:"Pedido", quotes:"Orçamento", services:"Solicitação"};
  const state = {records: [], items: [], professionals: [], csrf: "", authenticated: false};
  let source = p.data || {};
  const simulationKey = "nexora-preview:" + p.slug;
  if (p.mode === "preview") {
    try { state.records = JSON.parse(sessionStorage.getItem(simulationKey)) || []; }
    catch { /* A prévia também funciona em memória. */ }
  }
  function saveSimulation() {
    try { sessionStorage.setItem(simulationKey, JSON.stringify(state.records)); }
    catch { /* O armazenamento do navegador pode estar desativado. */ }
  }
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const add = (parent, ...children) => { parent.append(...children); return parent; };
  const money = cents => cents == null ? "Sob consulta" : (cents / 100).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
  const button = (text, action) => {
    const node = el("button", text);
    node.type = "button";
    node.onclick = action;
    return node;
  };
  function input(form, name, label, type = "text", options = []) {
    const node = options.length ? el("select") : el(type === "textarea" ? "textarea" : "input");
    if (node.tagName === "SELECT") {
      for (const [value, text] of options) {
        const option = el("option", text);
        option.value = value;
        node.append(option);
      }
    } else if (node.tagName === "INPUT") node.type = type;
    node.name = name;
    node.required = true;
    add(form, add(el("label", label), node));
    return node;
  }
  function image(value, alt) {
    if (p.mode === "preview" && /^data:image\/(png|jpeg|gif|webp);base64,[a-zA-Z0-9+/=]+$/.test(value)) {
      const img=el("img"); img.src=value; img.alt=alt; return img;
    }
    if (!value || !/^(https?:\/\/|assets\/imagens\/|media\/[a-f0-9]{64}\.(png|jpeg|gif|webp)$|\.\.\/assets\/demo-[a-z-]+\.jpg$)/.test(value)) return el("span");
    const img = el("img");
    img.src = /^(assets\/|media\/|\.\.\/assets\/)/.test(value) ? base + value : value;
    img.alt = alt;
    return img;
  }
  const nicheArt = {
    barbearia:["M6 19 19 6M9 9l10 10","M5.5 14.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM5.5 3.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"],
    beleza:["M12 2c0 6 3.5 10 10 10-6.5 0-10 4-10 10 0-6-3.5-10-10-10 6.5 0 10-4 10-10Z"],
    restaurante:["M3 11h18M5 7c1-3 3.5-4 7-4s6 1 7 4M3 15h18M5 19h14"],
    assistencia:["M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM11 18h2"],
    generico:["M12 2 22 12 12 22 2 12 12 2Zm0 4 6 6-6 6-6-6 6-6Z"]
  };
  function emblem() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    for (const value of nicheArt[p.niche] || nicheArt.generico) {
      const path = document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",value);
      svg.append(path);
    }
    return svg;
  }
  function visual(value, alt, style, fallback=emblem()) {
    const figure=add(el("div",undefined,style),fallback);
    const img=image(value,alt);
    if (img.tagName === "IMG") {
      const failed=()=>{img.remove();fallback.hidden=false;};
      img.addEventListener("load",()=>{fallback.hidden=true;},{once:true});
      img.addEventListener("error",failed,{once:true});
      if (img.complete && img.naturalWidth) fallback.hidden=true;
      figure.append(img);
    }
    return figure;
  }
  function brandMark(value) {
    const initials=(p.name || "N").trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase();
    return visual(value, "", "brand-mark", el("span", initials));
  }
  function link(text, url) {
    const node = el("a", text);
    if (/^(https?:\/\/|#[a-z]|\.\.?\/)/i.test(url)) node.href = url;
    return node;
  }
  function whatsapp(target, text) {
    return "https://wa.me/" + target + "?text=" + encodeURIComponent(text);
  }
  function messageText(key, text) {
    const template = p.messages?.[key]?.trim();
    return template ? template + "\n\n" + text : text;
  }
  function contactLink(text, target, body) {
    const node = link(text, p.mode === "preview" ? "" : whatsapp(target, body));
    if (p.mode === "preview") node.setAttribute("aria-disabled", "true");
    return node;
  }
  async function api(route, data, signal) {
    const response = await fetch("/api/" + p.slug + "/" + route, data === undefined ? {} : {
      method:"POST", headers:{"Content-Type":"application/json", "X-CSRF-Token":state.csrf},
      body:JSON.stringify(data), signal
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      const error = new Error(result.erro || "Operação indisponível (" + response.status + ").");
      error.result = result;
      error.status = response.status;
      throw error;
    }
    return response.json();
  }
  function applyTheme() {
    const design = panel ? {...p, ...p.panel} : p;
    for (const [key, fallback] of Object.entries({bg:"#171714", surface:"#24241f", text:"#f8f3e8", accent:"#d9aa65"})) {
      const value = design[key] || fallback;
      document.documentElement.style.setProperty("--" + key, /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
    }
    for (const [key, fallback] of [["radius",16], ["spacing",24]]) {
      const value = Number(design[key]);
      document.documentElement.style.setProperty("--" + key, (value >= 4 && value <= 64 ? value : fallback) + "px");
    }
    if (["Georgia","system-ui","Arial","Verdana"].includes(design.font)) document.body.style.fontFamily = design.font;
    document.body.dataset.niche = p.niche;
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    const channels = accent.slice(1).match(/.{2}/g).map(value => parseInt(value,16)/255);
    const linear=channels.map(value=>value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4);
    const luminance=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
    document.documentElement.style.setProperty("--on-accent",luminance>.179?"#090d14":"#ffffff");
  }
  function followSections(entries, offset, activate, selectFirst=true) {
    if (!entries.length) return;
    let queued=false;
    const update=()=>{
      queued=false;
      const line=offset();
      const section=entries.findLast(item=>item.getBoundingClientRect().top <= line) || (selectFirst ? entries[0] : null);
      activate(section);
    };
    addEventListener("scroll",()=>{if(!queued){queued=true;requestAnimationFrame(update);}}, {passive:true});
    update();
  }
  const scrollMotion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth";
  function publicNavigation(header, menu, sections) {
    const toggle=button("Menu",()=>toggle.setAttribute("aria-expanded",String(toggle.getAttribute("aria-expanded")!=="true")));
    toggle.className="public-menu-toggle";
    toggle.setAttribute("aria-expanded","false");
    toggle.setAttribute("aria-controls",menu.id);
    header.append(toggle,menu);
    header.addEventListener("keydown",event=>{
      if(event.key==="Escape" && toggle.getAttribute("aria-expanded")==="true"){
        toggle.setAttribute("aria-expanded","false");toggle.focus();
      }
    });
    for (const anchor of menu.querySelectorAll("a")) anchor.addEventListener("click",()=>toggle.setAttribute("aria-expanded","false"));
    new ResizeObserver(()=>{
      document.documentElement.style.setProperty("--header-height",header.offsetHeight+"px");
    }).observe(header);
    followSections(sections,()=>header.offsetHeight+30,section=>{
      for (const anchor of menu.querySelectorAll('a[href^="#"]')) {
        if (section && anchor.hash === "#"+section.id) anchor.setAttribute("aria-current","location");
        else anchor.removeAttribute("aria-current");
      }
    },false);
  }
  function categoryNavigation(nav, groups) {
    let active;
    let expanded;
    let returnPosition;
    const select=group=>{
      if(active===group)return;
      active=group;
      for(const item of groups){
        item.group.classList.toggle("category-selected",item===group);
        if(item===group)item.tab.setAttribute("aria-current","location");
        else item.tab.removeAttribute("aria-current");
      }
      const area=nav.getBoundingClientRect(), chip=group.tab.getBoundingClientRect();
      if(chip.left<area.left || chip.right>area.right) nav.scrollBy({left:chip.left-area.left-12,behavior:scrollMotion()});
    };
    function sync(shouldScroll=true){
      const open=groups.find(item=>location.hash==="#todos-"+item.group.id);
      const previous=expanded;
      expanded=open;
      for(const item of groups){
        item.group.hidden=Boolean(open && item!==open);
        item.strip.classList.toggle("catalog-strip",item!==open && item.large);
        if(item.more)item.more.hidden=Boolean(open);
        if(item.back)item.back.hidden=item!==open;
        if(item.arrows)item.arrows.hidden=Boolean(open);
      }
      if(open){
        select(open);
        if(shouldScroll)open.group.scrollIntoView({block:"start",behavior:scrollMotion()});
      } else if(previous && returnPosition){
        previous.strip.scrollLeft=returnPosition.left;
        scrollTo({top:returnPosition.top,behavior:"instant"});
        previous.more?.focus({preventScroll:true});
        returnPosition=null;
      }
    }
    for(const item of groups){
      item.tab.addEventListener("click",event=>{
        if(expanded){
          event.preventDefault();
          history.replaceState(null,"","#"+item.group.id);
          returnPosition=null;
          sync(false);
          item.group.scrollIntoView({block:"start",behavior:scrollMotion()});
        }
        select(item);
      });
      if(!item.more)continue;
      item.more.addEventListener("click",event=>{
        event.preventDefault();
        returnPosition={top:scrollY,left:item.strip.scrollLeft};
        history.pushState(null,"",item.more.hash);
        sync();
        item.heading.focus({preventScroll:true});
      });
      item.back.onclick=()=>{
        if(returnPosition)history.back();
        else{history.replaceState(null,"","#"+item.group.id);sync(false);item.group.scrollIntoView();}
      };
    }
    addEventListener("hashchange",()=>sync());
    addEventListener("popstate",()=>sync());
    followSections(groups.map(item=>item.group),()=>nav.getBoundingClientRect().bottom+30,section=>{
      if(!expanded && nav.getBoundingClientRect().top < innerHeight) select(groups.find(item=>item.group===section));
    });
    sync(Boolean(location.hash));
  }
  function renderPublic() {
    root.replaceChildren();
    const header = add(el("header",undefined,"public-header"), brandMark(p.logo), el("strong", p.name));
    const menu=el("nav",undefined,"public-menu");
    menu.id="public-navigation";
    menu.setAttribute("aria-label","Navegação principal");
    const sections=[];
    const navLabels={catalog:"Catálogo",services:"Serviços",about:"Sobre",team:"Equipe",gallery:"Galeria",contact:"Contato",location:"Localização",hours:"Horários"};
    if (pageId) menu.append(link("Início",base + "index.html"));
    root.append(header);
    if (pageId) {
      const page = p.pages.find(item => item.id === pageId);
      if (page) root.append(add(el("section"),el("h1",page.title),el("p",page.text)));
    }
    for (const key of pageId ? p.sections.filter(key=>key==="footer") : p.sections) {
      const section = el(key === "footer" ? "footer" : "section", undefined, key);
      section.id = key;
      if (key === "hero") {
        const intro=add(el("div",undefined,"hero-copy"), el("h1", p.headline || p.name), el("p", p.description));
        if (p.sections.includes("catalog") && state.items.some(item=>item.available!==false)) {
          const cta=link(p.modules.includes("orders") ? "Explorar cardápio" : "Ver catálogo","#catalog");
          cta.className="primary-link";
          intro.append(cta);
        }
        add(section,intro,visual(p.cover,"","hero-media"));
      }
      if (key === "about" && p.about) add(section, el("h2", "Sobre"), el("p", p.about));
      if (["catalog","services"].includes(key)) {
        add(section, el("h2", key === "services" ? "Serviços" : "Catálogo"));
        const items = state.items.filter(item => item.available !== false);
        const modules = key === "catalog" ? p.modules.filter(module => labels[module]) : [];
        const forms = modules.map(module => requestForm(module));
        const orderForm = forms[modules.indexOf("orders")];
        if (orderForm) {
          orderForm.id = "sacola";
          const bar=link("Abrir sacola","#sacola");
          bar.className="checkout-bar";
          bar.hidden=true;
          let count=0;
          let checkoutVisible=false;
          const updateBar=()=>{bar.hidden=!count || checkoutVisible;};
          const observer=new IntersectionObserver(([entry])=>{
            checkoutVisible=entry.isIntersecting;
            updateBar();
          });
          observer.observe(orderForm);
          orderForm.addEventListener("cartchange",({detail})=>{
            count=detail.count;
            bar.textContent="Sacola · "+count+" "+(count===1?"item":"itens")+" · "+money(detail.total)+" →";
            for(const card of section.querySelectorAll("[data-catalog-id]")){
              const pill=card.querySelector(".product-quantity");
              const quantity=detail.quantity[card.dataset.catalogId] || 0;
              if(pill){pill.hidden=!quantity;pill.textContent=quantity+" na sacola";}
            }
            updateBar();
          });
          section.append(bar);
        }
        const ordered = [...new Set([...(source.categories || []).map(row => typeof row === "string" ? row : row.name),
                                     ...items.map(item => item.category || "")])];
        const categories = ordered.filter(category => items.some(item => (item.category || "") === category));
        const groups=[];
        const shortcuts = el("nav", undefined, "category-links");
        shortcuts.setAttribute("aria-label", "Categorias do " + (key === "catalog" ? "catálogo" : "serviço"));
        section.append(shortcuts);
        for (const [index, category] of categories.entries()) {
          const entry=(source.categories || []).find(row=>typeof row==="object" && row.name===category);
          const id=key+"-categoria-"+(entry?.id || index);
          const group=el("div",undefined,"category-group");
          group.id=id;
          const heading = el("h3", category || "Sem categoria");
          heading.tabIndex=-1;
          const tab=link(heading.textContent,"#"+id);
          shortcuts.append(tab);
          const filtered=items.filter(item=>(item.category || "") === category);
          const large=filtered.length>3;
          const grid = el("div", undefined, "grid");
          const head=add(el("div",undefined,"category-heading"),heading);
          let more,back,arrows;
          if(large){
            more=link("Ver todos · "+filtered.length,"#todos-"+id);
            back=button("Voltar ao catálogo",()=>{});
            back.hidden=true;
            arrows=add(el("div",undefined,"strip-arrows"),
              button("‹",()=>grid.scrollBy({left:-grid.clientWidth*.8,behavior:scrollMotion()})),
              button("›",()=>grid.scrollBy({left:grid.clientWidth*.8,behavior:scrollMotion()})));
            arrows.firstChild.setAttribute("aria-label","Cartões anteriores de "+heading.textContent);
            arrows.lastChild.setAttribute("aria-label","Próximos cartões de "+heading.textContent);
            head.append(more,back,arrows);
          }
          group.append(head,grid);
          const descriptor={group,heading,tab,strip:grid,large,more,back,arrows};
          groups.push(descriptor);
          for (const item of items.filter(item => (item.category || "") === category)) {
            const card = add(el("article",undefined,"product-card"), visual(item.image,item.name,"product-media"),
              el("h3", item.name), el("p", item.description));
            card.dataset.catalogId=item.id;
            if (item.featured) card.append(el("span","Destaque","product-badge"));
            const facts=add(el("div",undefined,"product-facts"),el("strong",money(item.cents)));
            if (p.modules.includes("appointments") && item.duration) facts.append(el("span",item.duration+" min"));
            card.append(facts);
            if (orderForm && item.cents != null) {
              const quantity=el("span",undefined,"product-quantity");
              quantity.hidden=true;
              const addItem = button("Adicionar à sacola", () => {
                const changed = orderForm.addItem(item.id);
                addItem.textContent = changed ? "Adicionar mais" : "Quantidade máxima";
              });
              addItem.setAttribute("aria-label", "Adicionar " + item.name + " à sacola");
              card.append(quantity,addItem);
            }
            grid.append(card);
          }
          section.append(group);
        }
        if (orderForm) shortcuts.append(link("Ver sacola", "#sacola"));
        section.append(...forms);
        if(groups.length) requestAnimationFrame(()=>categoryNavigation(shortcuts,groups));
        else if(!orderForm) shortcuts.remove();
      }
      if (key === "gallery" && p.gallery.length) add(section, el("h2", "Galeria"), add(el("div", undefined, "grid"), ...p.gallery.map(value => visual(value,"Galeria","product-media"))));
      if (key === "team" && state.professionals.length) add(section, el("h2", "Equipe"), ...state.professionals.map(person => el("p", person.name)));
      if (key === "hours") {
        const orderSchedule = source.order_schedule ?? source.schedule;
        if (source.hours || p.hours || p.modules.includes("orders") && orderSchedule) section.append(el("h2","Horários"));
        if (source.hours || p.hours) section.append(el("p", source.hours || p.hours));
        if (p.modules.includes("orders") && orderSchedule) {
          const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
          section.append(el("h3","Recebimento de pedidos"), add(el("ul"),
            ...weekdays.map((label, day) => el("li", label + " · " +
              ((orderSchedule[day] || []).filter(Boolean).join(", ") || "Fechado")))));
        }
      }
      if (key === "location" && p.address) add(section, el("h2", "Localização"), el("p", p.address));
      if (key === "social" && p.instagram) section.append(link("Instagram", p.instagram));
      if (key === "contact" && p.whatsapp) section.append(contactLink("Fale com a equipe", p.whatsapp, "Olá!"));
      if (key === "footer") {
        if (p.footer) section.append(el("p", p.footer));
        section.append(link("Desenvolvido por Nexora", p.signature?.url || ""));
        if (p.signature?.whatsapp) section.append(contactLink("Contato Nexora", p.signature.whatsapp, "Olá, Nexora!"));
      }
      if (section.childElementCount) {
        root.append(section);
        if(navLabels[key]){
          menu.append(link(navLabels[key],"#"+key));
          sections.push(section);
        }
      }
    }
    for (const page of Array.isArray(p.pages)?p.pages:[]) menu.append(link(page.title,base + "paginas/" + page.id + ".html"));
    if(p.whatsapp)menu.append(contactLink("WhatsApp",p.whatsapp,"Olá, "+p.name+"!"));
    if(menu.childElementCount) publicNavigation(header,menu,sections);
  }
  const businessDate = () => new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Sao_Paulo"}).format(new Date());
  const timeMinutes = value => {
    const [hour, minute] = (value || "").split(":").map(Number);
    return hour * 60 + minute;
  };
  const timeLabel = minutes => [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2,"0")).join(":");

  function simulatedSlots(day, selected, professional, excluding) {
    const duration = state.items.filter(item => selected.includes(item.id)).reduce((total, item) => total + item.duration, 0);
    const weekday = (new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7;
    const slots = new Set();
    for (const person of state.professionals.filter(person => person.available !== false
        && (!professional || person.id === professional) && selected.every(id => person.items.includes(id)))) {
      for (const period of (person.schedule ?? source.schedule)?.[weekday] || []) {
        const [start, end] = period.split("-").map(timeMinutes);
        for (let minute = start; minute + duration <= end && duration > 0; minute += source.step || 15) {
          const blocked = (source.previewBlocks || []).some(block => block.day === day && block.professional === person.id &&
            minute < block.end && minute + duration > block.start);
          const occupied = state.records.some(record => record.module === "appointments" && record.codigo !== excluding && record.data === day &&
            record.profissional_id === person.id && minute < timeMinutes(record.horario) + record.duracao &&
            minute + duration > timeMinutes(record.horario));
          if (!blocked && !occupied) slots.add(timeLabel(minute));
        }
      }
    }
    return [...slots].sort();
  }

  function appointmentFields(form, result, record) {
    const services = state.items.filter(item => item.available !== false && item.duration && item.cents != null);
    const serviceArea=add(el("fieldset",undefined,"checkout-fields"),el("legend","Serviços"));
    const timeArea=add(el("fieldset",undefined,"checkout-fields"),el("legend","Profissional e horário"));
    const serviceCards=el("div",undefined,"service-options");
    const estimate=el("output",undefined,"appointment-summary");
    const slotGroups=el("div",undefined,"slot-groups");
    serviceArea.append(serviceCards);
    form.append(serviceArea,timeArea,estimate);
    const selected = input(serviceArea, "servicos", "Selecionar serviços pela lista", "text",
      services.length ? services.map(item => [item.id, item.name]) : [["", "Nenhum serviço disponível"]]);
    selected.multiple = true;
    selected.size = Math.min(4, selected.options.length);
    const professional = input(timeArea, "profissional", "Profissional", "text", [["", "Qualquer profissional"],
      ...state.professionals.filter(person => person.available !== false).map(person => [person.id, person.name])]);
    professional.required = false;
    const day = input(timeArea, "data", "Data", "date");
    const usesAvailability = p.mode === "dynamic" || p.mode === "preview" && p.package !== "static";
    const slot = input(timeArea, "horario", "Horário", "time", usesAvailability ? [["", "Consulte os horários"]] : []);
    const serviceButtons=new Map();
    for(const item of services){
      const toggle=button("",()=>{
        const option=[...selected.options].find(choice=>choice.value===item.id);
        option.selected=!option.selected;
        selected.dispatchEvent(new Event("change"));
      });
      toggle.className="service-choice";
      toggle.append(el("strong",item.name));
      if(item.description)toggle.append(el("span",item.description));
      toggle.append(el("span",item.duration+" min · "+money(item.cents)));
      serviceButtons.set(item.id,toggle);
      serviceCards.append(toggle);
    }
    const summarize=()=>{
      const ids=[...selected.selectedOptions].map(option=>option.value);
      const chosen=services.filter(item=>ids.includes(item.id));
      for(const [id,toggle] of serviceButtons)toggle.setAttribute("aria-pressed",String(ids.includes(id)));
      for(const toggle of slotGroups.querySelectorAll("button"))toggle.setAttribute("aria-pressed",String(toggle.textContent===slot.value));
      estimate.textContent=chosen.length ? [
        chosen.length+(chosen.length===1?" serviço":" serviços"),
        chosen.reduce((sum,item)=>sum+item.duration,0)+" min",money(chosen.reduce((sum,item)=>sum+item.cents,0)),
        day.value ? day.value.split("-").reverse().join("/") : "",slot.value
      ].filter(Boolean).join(" · ") : "Escolha um ou mais serviços.";
    };
    if (record) {
      day.value = record.data || "";
      professional.value = record.profissional_id || "";
      for (const option of selected.options) option.selected = (record.servicos || [record.servico_id]).includes(option.value);
    }
    const fillSlots = (times, label) => {
      const empty = el("option", label);
      empty.value = "";
      slot.replaceChildren(empty, ...times.map(time => {
        const option = el("option", time);
        option.value = time;
        return option;
      }));
      slotGroups.replaceChildren();
      for(const [label,from,until] of [["Manhã",0,720],["Tarde",720,1080],["Noite",1080,1440]]){
        const values=times.filter(time=>timeMinutes(time)>=from && timeMinutes(time)<until);
        if(!values.length)continue;
        const row=add(el("div",undefined,"slot-period"),el("strong",label));
        row.append(add(el("div",undefined,"slot-options"),...values.map(time=>button(time,()=>useSlot(time)))));
        slotGroups.append(row);
      }
      summarize();
    };
    const useSlot = time => {
      if (!Array.from(slot.options || []).some(option => option.value === time) && usesAvailability) {
        const option = el("option", time);
        option.value = time;
        slot.append(option);
      }
      slot.value = time;
      summarize();
    };
    for(const control of [selected,day,slot])control.addEventListener("change",summarize);
    if (record?.horario) useSlot(record.horario);
    summarize();
    if (!usesAvailability) {
      timeArea.append(el("p","Pré-agendamento sujeito à confirmação do estabelecimento.","form-hint"));
      return useSlot;
    }
    day.min = source.today || businessDate();

    let revision = 0;
    let queried = false;
    let refreshTimer;
    const invalidate = () => {
      revision++;
      fillSlots([], "Consulte os horários");
      result.textContent = "";
    };
    async function consult(interactive) {
      clearTimeout(refreshTimer);
      invalidate();
      const request = revision;
      if (interactive ? !selected.reportValidity() || !day.reportValidity() : !selected.checkValidity() || !day.checkValidity()) return;
      const ids = [...selected.selectedOptions].map(option => option.value).filter(Boolean);
      if (!ids.length) { result.textContent = "Selecione um serviço disponível."; return; }
      queried = true;
      const query = new URLSearchParams({profissional:professional.value, data:day.value});
      for (const id of ids) query.append("servicos", id);
      if (record?.codigo) query.set("codigo", record.codigo);
      result.textContent = "Consultando horários…";
      try {
        const times = p.mode === "preview" ? simulatedSlots(day.value, ids, professional.value, record?.codigo)
          : (await api("horarios-livres?" + query)).horarios;
        if (request !== revision) return;
        fillSlots(times, times.length ? "Selecione um horário disponível" : "Sem horários nesta data");
        result.textContent = times.length ? "Escolha um horário da lista. Os demais horários estão indisponíveis." : "Sem horários nesta data.";
        if (times.length && interactive) slot.focus();
      } catch (error) {
        if (request === revision) result.textContent = error.message;
      }
    }
    for (const control of [selected, professional, day]) control.addEventListener("change",()=>{
      invalidate();
      clearTimeout(refreshTimer);
      if (queried) refreshTimer=setTimeout(()=>consult(false),180);
    });
    timeArea.append(button("Consultar horários",()=>consult(true)),slotGroups);
    return useSlot;
  }

  function orderFields(form) {
    const heading = el("h4", "Sacola");
    const summary = el("output", undefined, "cart-summary");
    summary.setAttribute("aria-live", "polite");
    add(form, heading, summary);
    const cartItems=add(el("details",undefined,"cart-items"), el("summary","Itens, quantidades e opções"));
    cartItems.open=true;
    form.append(cartItems);
    const rows = new Map();
    for (const item of state.items.filter(item => item.available !== false && item.cents != null)) {
      const line = el("div", undefined, "cart-line");
      const thumbnail=visual(item.image,item.name,"cart-thumbnail");
      const quantity = input(line, "item:" + item.id, item.name + " · " + money(item.cents), "number");
      quantity.min = 0;
      quantity.max = 99;
      quantity.value = 0;
      const changeQuantity = delta => {
        const previous = Number(quantity.value);
        quantity.value = Math.max(0, Math.min(99, previous + delta));
        refresh();
        return Number(quantity.value) !== previous;
      };
      const controls = add(el("div", undefined, "cart-quantity"),
        button("−", () => changeQuantity(-1)), quantity.parentElement, button("+", () => changeQuantity(1)));
      controls.firstElementChild.setAttribute("aria-label", "Remover uma unidade de " + item.name);
      controls.lastElementChild.setAttribute("aria-label", "Adicionar uma unidade de " + item.name);
      line.append(add(el("div",undefined,"cart-line-head"),thumbnail,controls));
      const options = el("div", undefined, "cart-options");
      const variants = (item.variants || []).map(group => ({
        group, choice: input(options, "variant:" + item.id + ":" + group.id, group.name, "text",
          [["", "Selecionar"], ...group.options.map(option => [option.id, option.name + " · " + money(option.cents)])])
      }));
      const extras = (item.extras || []).map(extra => ({
        extra, choice: input(options, "extra:" + item.id + ":" + extra.id, extra.name + " · " + money(extra.cents), "checkbox")
      }));
      for (const {choice} of extras) choice.required = false;
      const observation = input(options, "observation:" + item.id, "Observação do item");
      observation.required = false;
      observation.maxLength = 180;
      line.append(options);
      cartItems.append(line);
      rows.set(item.id, {item, quantity, variants, extras, options, observation, changeQuantity});
    }
    form.addItem = id => rows.get(id)?.changeQuantity(1);
    const deliveryFields=add(el("fieldset",undefined,"checkout-fields"),el("legend","Entrega ou retirada"));
    const paymentFields=add(el("fieldset",undefined,"checkout-fields"),el("legend","Pagamento"));
    form.append(deliveryFields,paymentFields);
    const method = input(deliveryFields, "modalidade", "Modalidade", "text", (source.methods || ["Retirada","Entrega"]).map(value => [value, value]));
    const payment = input(paymentFields, "pagamento", "Pagamento", "text", (source.payments || ["Pix","Dinheiro"]).map(value => [value, value]));
    const address = ["rua","numero","bairro"].map(name => input(deliveryFields, name, {rua:"Rua",numero:"Número",bairro:"Bairro"}[name]));
    const change = input(paymentFields, "troco", "Troco para (R$)", "number");
    change.required = false;
    change.min = 0;
    change.step = "0.01";
    input(form, "observacoes", "Observações", "textarea").required = false;

    function checkout() {
      const items = [];
      const lines = [];
      const messageLines = [];
      let subtotal = 0;
      for (const {item, quantity, variants, extras, observation} of rows.values()) {
        const amount = Number(quantity.value);
        if (!Number.isInteger(amount) || amount < 1 || amount > 99) continue;
        const chosenExtras = extras.filter(({choice}) => choice.checked).map(({extra}) => extra);
        const chosenVariants = Object.fromEntries(variants.filter(({choice}) => choice.value)
          .map(({group, choice}) => [group.id, choice.value]));
        const options = [...chosenExtras, ...variants.flatMap(({group, choice}) => group.options.filter(option => option.id === choice.value))];
        const price = amount * (item.cents + options.reduce((sum, option) => sum + option.cents, 0));
        subtotal += price;
        const note = observation.value.trim();
        items.push({id:item.id, quantidade:amount, extras:chosenExtras.map(extra => extra.id), variacoes:chosenVariants,
          ...(note ? {observacao:note} : {})});
        lines.push(amount + " × " + item.name + (options.length ? " (" + options.map(option => option.name).join(", ") + ")" : ""));
        messageLines.push(amount + "x " + item.name + " — " + money(price) +
          (options.length ? "\nOPÇÕES: " + options.map(option => option.name).join(", ") : "") +
          (note ? "\n(Obs.: " + note + ")" : ""));
      }
      const fees = Object.entries(source.neighborhoods || {});
      const district = address[2].value.trim().toLocaleLowerCase("pt-BR");
      const entry = fees.find(([name]) => name.toLocaleLowerCase("pt-BR") === district);
      const fee = method.value !== "Entrega" ? 0 : fees.length ? entry?.[1] ?? null : source.fee || 0;
      const cash = payment.value === "Dinheiro" && change.value ? Math.round(Number(change.value) * 100) : null;
      return {items, lines, messageLines, subtotal, fee, cash, district};
    }
    function refresh() {
      for (const {quantity, variants, extras, options, observation} of rows.values()) {
        const active = Number(quantity.value) > 0;
        options.hidden = !active;
        observation.disabled = !active;
        for (const {group, choice} of variants) {
          choice.disabled = !active;
          choice.required = active && Boolean(group.required);
        }
        for (const {choice} of extras) choice.disabled = !active;
      }
      const delivery = method.value === "Entrega";
      for (const field of address) {
        field.disabled = !delivery;
        field.required = delivery;
        field.parentElement.hidden = !delivery;
      }
      change.disabled = payment.value !== "Dinheiro";
      change.parentElement.hidden = change.disabled;
      const cart = checkout();
      const quantity=Object.fromEntries(cart.items.map(item=>[item.id,item.quantidade]));
      form.dispatchEvent(new CustomEvent("cartchange",{detail:{
        count:cart.items.reduce((total,item)=>total+item.quantidade,0),
        total:cart.subtotal+(cart.fee || 0),quantity
      }}));
      if (!cart.items.length) {
        summary.textContent = "A sacola está vazia.";
        return;
      }
      const list = add(el("ul"), ...cart.lines.map(line => el("li", line)));
      const totals = cart.fee === null ? cart.district ? "Entrega indisponível para este bairro." : "Informe o bairro para calcular a entrega."
        : "Taxa: " + money(cart.fee) + " · Total: " + money(cart.subtotal + cart.fee);
      summary.replaceChildren(list, el("p", "Subtotal: " + money(cart.subtotal)), el("p", totals));
    }
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    refresh();
    return checkout;
  }

  function messageFields(entries) {
    return entries.filter(([, value]) => value != null && String(value).trim())
      .map(([label, value]) => label + ": " + value);
  }
  function manualMessage(module, data, cart, custom) {
    const day = data.data?.split("-").reverse().join("/");
    const person = state.professionals.find(item => item.id === data.profissional);
    const itemName = id => state.items.find(item => item.id === id)?.name;
    const fields = messageFields([
      ["NOME", data.nome], ["WHATSAPP", data.whatsapp], ["DATA", day],
      ["HORÁRIO SOLICITADO", data.horario], ["PROFISSIONAL", person?.name],
      ["SERVIÇO", data.servicos?.map(itemName).filter(Boolean).join(", ") || itemName(data.servico)],
      ["MARCA", data.marca], ["MODELO", data.modelo], ["DESCRIÇÃO", data.problema],
      ...Object.entries(custom)
    ]);
    if (cart) fields.push("PEDIDO:\n\n" + cart.messageLines.join("\n\n"), ...messageFields([
      ["MODALIDADE", data.modalidade], ["ENDEREÇO", [data.rua, data.numero, data.bairro].filter(Boolean).join(", ")],
      ["PAGAMENTO", data.pagamento], ["TAXA DE ENTREGA ESTIMADA", data.modalidade === "Entrega" ? money(cart.fee) : ""],
      ["TOTAL ESTIMADO", money(cart.subtotal + cart.fee)],
      ["TROCO PARA", cart.cash == null ? "" : money(cart.cash)]
    ]));
    fields.push(...messageFields([["OBSERVAÇÕES", data.observacoes]]));
    const status = p.mode === "static" && module === "appointments"
      ? "Pré-agendamento sujeito à confirmação"
      : "Solicitação sem confirmação automática";
    fields.push("STATUS: " + status);
    if (p.mode === "dynamic") {
      fields.push("Estabelecimento: confira se a solicitação já consta no painel antes de registrá-la manualmente.");
    }
    return messageText(messageKeys[module], fields.join("\n\n"));
  }
  function technicalFailure(error) {
    if (error.result?.motivo === "acesso_suspenso" ||
        error.result?.erro === "Este serviço encontra-se temporariamente indisponível. Por favor, tente novamente mais tarde.") return false;
    return [500, 502, 503, 504].includes(error.status) || (!error.status &&
      (error instanceof TypeError || error instanceof SyntaxError || error.name === "TimeoutError"));
  }
  function requestForm(module, admin = null, record = null) {
    const form = el("form");
    form.className="request-form request-"+module;
    form.append(el("h3", labels[module]));
    const details = () => Object.fromEntries(new FormData(form));
    const result = el("output");
    result.setAttribute("aria-live", "polite");
    let chooseSlot;
    let checkout;
    if (module === "appointments") {
      chooseSlot = appointmentFields(form, result, record);
    } else if (module === "orders") {
      checkout = orderFields(form);
    } else {
      if (p.niche === "assistencia") {
        input(form, "marca", "Marca");
        input(form, "modelo", "Modelo");
        input(form, "servico", "Serviço solicitado", "text", state.items.filter(i => i.available !== false).map(i => [i.id,i.name]));
      }
      input(form, "problema", "Descrição da solicitação", "textarea");
      for (const field of Array.isArray(p.fields) ? p.fields : []) {
        const types = {text:"text", textarea:"textarea", number:"number", date:"date", select:"text", checkbox:"checkbox"};
        if (!Object.hasOwn(types, field.type)) continue;
        const options = field.type === "select" && Array.isArray(field.options) ? field.options.map(value => [value,value]) : [];
        input(form, "custom:" + field.id, field.label, types[field.type], options).required = Boolean(field.required);
      }
    }
    const identity=add(el("fieldset",undefined,"checkout-fields"),el("legend","Seus dados"));
    form.append(identity);
    input(identity, "nome", "Nome");
    input(identity, "whatsapp", "Seu WhatsApp", "tel");
    const submit = el("button", p.mode === "static" ? "Preparar mensagem" : "Registrar solicitação");
    if (record) for (const key of ["nome","whatsapp"]) form.elements[key].value = record[key] || "";
    add(form, submit, result);
    let last;
    let requestKey;
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      result.textContent = "";
      let whatsappWindow;
      try {
        const data = details();
        if (module === "appointments") {
          data.servicos = new FormData(form).getAll("servicos");
        }
        let cart;
        if (module === "orders") {
          cart = checkout();
          if (!cart.items.length) throw new Error("Adicione itens ao pedido.");
          if (cart.fee === null) throw new Error("Bairro fora da área de entrega.");
          if (cart.cash !== null && cart.cash < cart.subtotal + cart.fee) {
            throw new Error("Informe um valor para troco igual ou maior que o total.");
          }
          data.itens = cart.items;
          for (const item of cart.items) delete data["observation:" + item.id];
          if (cart.cash !== null) data.troco = cart.cash;
          else delete data.troco;
        }
        const custom = Object.fromEntries((Array.isArray(p.fields) ? p.fields : [])
          .filter(field => data["custom:" + field.id]).map(field => [field.label, data["custom:" + field.id]]));
        if (admin && p.mode === "dynamic") {
          const acao = module === "appointments" ? record ? "reagendar" : "agendar" : "registrar";
          await api("painel",{...data,acao,module,codigo:record?.codigo});
          await admin();
        } else if (p.mode === "dynamic") {
          const payload = JSON.stringify(data);
          if (payload !== last) requestKey = globalThis.crypto?.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,"0")).join("");
          last = payload;
          const routes = {appointments:"agendar",orders:"pedido",quotes:"orcamento",services:"solicitacao"};
          whatsappWindow = window.open("about:blank", "_blank");
          if (whatsappWindow) whatsappWindow.opener = null;
          let answer;
          try {
            answer = await api(routes[module], {...data, chave:requestKey}, AbortSignal.timeout(15000));
            if (!answer?.codigo || !/^https:\/\/wa\.me\/\d+\?text=/.test(answer.whatsapp)) {
              throw new SyntaxError("Resposta de registro incompleta.");
            }
          } catch (error) {
            if (!technicalFailure(error)) throw error;
            const notice = module === "appointments"
              ? "Não foi possível confirmar seu agendamento automaticamente. Envie a mensagem preparada pelo WhatsApp e tente novamente, se necessário. Caso o problema persista, não se preocupe! O estabelecimento poderá realizar seu agendamento manualmente o mais breve possível."
              : "Não foi possível confirmar o registro automaticamente. Envie a mensagem preparada pelo WhatsApp para atendimento manual.";
            result.append(el("p", notice), el("p", "Se você tentar novamente, confira com o estabelecimento antes de solicitar um novo registro."),
              link("Abrir WhatsApp", whatsapp(p.whatsapp, manualMessage(module, data, cart, custom))));
            return;
          }
          const label = [answer.codigo, answer.status, answer.total == null ? "" : money(answer.total)].filter(Boolean);
          result.replaceChildren(el("p", label.join(" · ")), link("Abrir WhatsApp", answer.whatsapp));
          if (whatsappWindow && !whatsappWindow.closed) {
            const target = whatsappWindow;
            whatsappWindow = null;
            try { target.location.replace(answer.whatsapp); }
            catch { target.close(); }
          }
        } else if (p.mode === "preview") {
          const simulated = {...data, codigo:record?.codigo || "SIM-" + Date.now(), module,
            status:"simulado", campos:custom};
          if (module === "appointments") {
            const services = state.items.filter(item => data.servicos.includes(item.id));
            simulated.servico = services.map(item => item.name).join(", ");
            simulated.duracao = services.reduce((total, item) => total + item.duration, 0);
            simulated.total = services.reduce((total, item) => total + item.cents, 0);
            const person = state.professionals.find(person =>
              (!data.profissional || person.id === data.profissional) &&
              simulatedSlots(data.data, data.servicos, person.id, record?.codigo).includes(data.horario));
            if (p.package !== "static" && !person) throw new Error("Horário indisponível na simulação. Consulte novamente.");
            simulated.profissional_id = person?.id || data.profissional;
            simulated.profissional = person?.name || "";
          }
          if (checkout) {
            const cart = checkout();
            simulated.total = cart.subtotal + cart.fee;
            simulated.itens = cart.items.map((item, index) => ({...item, produto:cart.lines[index].split(" × ")[1]}));
          }
          state.records = [simulated, ...state.records.filter(item => item.codigo !== simulated.codigo)];
          saveSimulation();
          result.textContent = "Solicitação simulada.";
          if (admin) await admin();
        } else {
          result.replaceChildren(link("Abrir WhatsApp",
            whatsapp(p.whatsapp, manualMessage(module, data, cart, custom))));
        }
      } catch (error) {
        result.textContent = error.message;
        if (chooseSlot && error.result?.alternativa) {
          const slot = form.elements.horario;
          slot.options[slot.selectedIndex]?.remove();
          slot.value = "";
          result.append(button("Usar " + error.result.alternativa, () => chooseSlot(error.result.alternativa)));
        }
      } finally {
        whatsappWindow?.close();
        submit.disabled = false;
      }
    };
    return form;
  }
  function agendaGrid(target, team, dates, records, blocks, viewRecord) {
    const columns = dates.flatMap(date => team.map(person => {
      const calendarDate = new Date(date + "T12:00:00Z");
      const weekday = (calendarDate.getUTCDay() + 6) % 7;
      const intervals = (person.schedule?.[weekday] || []).filter(Boolean).map(period => period.split("-").map(timeMinutes));
      const bookings = records.filter(item => item.data === date && item.profissional_id === person.id &&
        !["cancelado", "recusado", "expirado", "faltou"].includes(item.status));
      const closures = blocks.filter(block => block.day === date && block.professional === person.id);
      return {calendarDate, person, intervals, bookings, closures};
    }));
    target.replaceChildren();
    if (!columns.length) {
      target.append(el("p", "Nenhum profissional disponível para exibir na grade."));
      return;
    }
    const spans = columns.flatMap(({intervals, bookings, closures}) => [
      ...intervals,
      ...bookings.map(item => [timeMinutes(item.horario), timeMinutes(item.horario) + (item.duracao || 30)]),
      ...closures.map(block => [block.start, block.end])
    ]).filter(span => span.every(Number.isFinite));
    const start = Math.floor((spans.length ? Math.min(...spans.map(([from]) => from)) : 480) / 60) * 60;
    const end = Math.max(start + 60, Math.ceil((spans.length ? Math.max(...spans.map(([, until]) => until)) : 1080) / 60) * 60);
    const axis = el("div", undefined, "agenda-column");
    const ruler = el("div", undefined, "agenda-ruler");
    for (let minute = start; minute < end; minute += 60) ruler.append(el("span", timeLabel(minute)));
    axis.append(el("strong", "Horário", "agenda-heading"), ruler);
    const grid = el("div", undefined, "agenda-grid");
    grid.style.setProperty("--agenda-columns", columns.length);
    grid.style.setProperty("--agenda-hours", (end - start) / 60);
    grid.append(axis);
    function place(node, from, until) {
      node.style.setProperty("--agenda-top", (100 * (from - start) / (end - start)) + "%");
      node.style.setProperty("--agenda-span", (100 * (until - from) / (end - start)) + "%");
      return node;
    }
    const format = new Intl.DateTimeFormat("pt-BR", {weekday:"short", day:"2-digit", month:"2-digit", timeZone:"UTC"});
    const nowAt = timeMinutes(new Intl.DateTimeFormat("pt-BR", {hour:"2-digit", minute:"2-digit",
      hourCycle:"h23",timeZone:"America/Sao_Paulo"}).format(new Date()));
    for (const {calendarDate, person, intervals, bookings, closures} of columns) {
      const label = format.format(calendarDate) + " · " + person.name;
      const track = el("div", undefined, "agenda-track");
      track.setAttribute("aria-label", label);
      for (const [from, until] of intervals) track.append(place(el("span", undefined, "agenda-open"), from, until));
      for (const block of closures) track.append(place(el("span", "Bloqueado " + block.intervalo, "agenda-block"), block.start, block.end));
      for (const booking of bookings) {
        const from = timeMinutes(booking.horario);
        const text = booking.horario + " · " + booking.nome + " · " + booking.servico;
        const event = button(text, () => viewRecord(booking.codigo));
        event.className = "agenda-event";
        event.dataset.status = booking.status;
        track.append(place(event, from, from + (booking.duracao || 30)));
      }
      if(calendarDate.toISOString().slice(0,10)===businessDate() && nowAt>=start && nowAt<=end){
        const marker=place(el("span",undefined,"agenda-current"),nowAt,nowAt);
        marker.title="Hora atual · "+timeLabel(nowAt);
        track.append(marker);
      }
      grid.append(add(el("div", undefined, "agenda-column"), el("strong", label, "agenda-heading"), track));
    }
    target.append(grid);
  }

  async function renderPanel() {
    root.replaceChildren(add(el("header",undefined,"panel-header"), brandMark(p.panel?.logo || p.logo),
      add(el("div",undefined,"panel-identity"),el("strong",p.name),el("span","Painel do lojista"))));
    const status = el("output");
    if (!state.authenticated && p.mode !== "preview") {
      const form = add(el("form",undefined,"panel-login"),el("h1","Acesso ao painel"),
        el("p","Digite o PIN do estabelecimento para entrar."));
      input(form, "pin", "PIN do estabelecimento", "password").inputMode = "numeric";
      const login = el("button", "Entrar");
      add(form, login, status);
      form.onsubmit = async event => {
        event.preventDefault();
        try {
          const result = await api("sessao", Object.fromEntries(new FormData(form)));
          state.authenticated = true;
          state.csrf = result.csrf;
          await renderPanel();
        } catch (error) { status.textContent = error.message; }
      };
      root.append(form);
      return;
    }
    root.append(status);
    let module = p.modules.find(m => labels[m]);
    let polling;
    let audio;
    let knownOrders;
    let updateActiveOrders;
    let viewRevision = 0;
    const agendaFilters = {date:source.today || businessDate(), period:"day", professional:"", search:""};
    let editedForm;
    const confirmAction=message=>p.mode==="preview" || confirm(message);
    function mayNavigate(){
      return !editedForm?.isConnected || confirmAction("Descartar as alterações ainda não salvas deste formulário?");
    }
    function beginView() {
      updateActiveOrders = null;
      editedForm=null;
      return ++viewRevision;
    }
    const alert = el("output");
    alert.setAttribute("aria-live","polite");
    root.append(alert);
    async function pollOrders() {
      try {
        const active = updateActiveOrders;
        const response = await api("painel?module=orders");
        const pending = response.novos || [];
        const fresh = pending.filter(id => knownOrders && !knownOrders.includes(id));
        knownOrders = pending;
        if (!fresh.length) return;
        alert.textContent = fresh.length + " novo(s) pedido(s).";
        if (active && active === updateActiveOrders) active(response);
        if (audio?.state === "running") {
          const oscillator = audio.createOscillator();
          const volume = audio.createGain();
          oscillator.frequency.value = 660;
          volume.gain.value = .06;
          oscillator.connect(volume).connect(audio.destination);
          oscillator.start();
          oscillator.stop(audio.currentTime + .25);
        }
      } catch (error) {
        alert.textContent = error.message;
      }
    }
    const nav = el("nav",undefined,"panel-navigation");
    nav.setAttribute("aria-label","Módulos do painel");
    root.append(nav);
    root.classList.toggle("side",p.panel?.navigation === "side");
    const content = el("section",undefined,"panel-content");
    content.addEventListener("input",event=>{if(event.target.form)editedForm=event.target.form;});
    root.append(content);
    const moduleIcons={appointments:"◷",orders:"▤",services:"◇",quotes:"▱",catalog:"▦",customers:"◉",configuration:"⚙"};
    const moduleButton=(name,key,open)=>{
      const item=button(name,async()=>{
        if(!mayNavigate())return;
        for(const other of nav.querySelectorAll("[data-module]"))other.setAttribute("aria-pressed",String(other===item));
        await open();
      });
      const icon=el("span",moduleIcons[key],"panel-icon");
      icon.setAttribute("aria-hidden","true");
      item.prepend(icon); item.dataset.module=key; item.setAttribute("aria-pressed",String(module===key));
      return item;
    };
    const statusNames={novo:"Novo",preparo:"Em preparo",pronto:"Pronto",entrega:"Em entrega",
      concluido:"Concluído",cancelado:"Cancelado",pendente:"Pendente",agendado:"Agendado",
      recusado:"Recusado",expirado:"Expirado",faltou:"Não compareceu",simulado:"Simulado"};
    const statusName=value=>statusNames[value] || value;
    function drawRecord(record, selected, transitions, peers) {
      const cardHeader=add(el("div",undefined,"record-header"),el("h3",record.nome),
        el("span",statusName(record.status),"status-pill"));
      const row = add(el("article",undefined,"record-card"),cardHeader,
        el("p",record.codigo,"record-code"),
        el("p",[record.data, record.horario, record.servico, record.profissional].filter(Boolean).join(" · ")));
      if(record.criado){
        const created=new Date(record.criado);
        if(!Number.isNaN(created.valueOf()))row.append(el("p",
          new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(created),"record-date"));
      }
      if(record.modalidade)row.append(el("p",record.modalidade+" · "+(record.pagamento || ""),"record-mode"));
      const details=add(el("details",undefined,"record-extra"),el("summary","Dados complementares"));
      const address=Object.values(record.endereco || {}).filter(Boolean).join(", ");
      if(address)details.append(el("p",address));
      if(record.observacoes)details.append(el("p",record.observacoes));
      if(details.childElementCount>1)row.append(details);
      row.tabIndex = -1;
      row.dataset.search = (record.nome + " " + record.codigo).toLowerCase();
      row.dataset.ref = record.codigo;
      row.dataset.status = record.status;
      if (record.total != null) row.append(el("p",money(record.total)));
      if (record.problema) row.append(el("p",record.problema));
      if (record.marca || record.modelo) row.append(el("p",[record.marca,record.modelo].filter(Boolean).join(" ")));
      const fields = Object.entries(record.campos || {});
      if (fields.length) {
        row.append(add(el("dl", undefined, "record-fields"),
          ...fields.flatMap(([name, value]) => [el("dt", name), el("dd", value)])));
      }
      for (const item of record.itens || []) row.append(el("p",[
        item.quantidade + " × " + item.produto,...(item.variacoes||[]),...(item.adicionais||[]),item.observacao
      ].filter(Boolean).join(" · ")));
      if (selected === "appointments" && record.status === "agendado") {
        row.append(add(el("details"),el("summary","Reagendar"),requestForm(selected,()=>show(selected),record)));
      }
      const actions=el("div",undefined,"record-actions");
      for (const next of transitions?.[record.status] || []) {
        const control=button(statusName(next),async()=>{
          if(!mayNavigate())return;
          if(["cancelado","recusado"].includes(next) && !confirmAction("Confirma a alteração deste atendimento?"))return;
          control.disabled=true;
          try {
            await api("painel", {module:selected, acao:"status", codigo:record.codigo, status:next});
            status.textContent="Status atualizado.";
            await show(selected);
          } catch (error) { row.append(el("p",error.message)); }
          finally {control.disabled=false;}
        });
        actions.append(control);
      }
      if(actions.childElementCount)row.append(actions);
      if (record.whatsapp && p.mode !== "preview") {
        const text = "Olá, " + record.nome + "! Atendimento " + record.codigo + " · " +
          [record.data, record.horario, record.status].filter(Boolean).join(" ");
        if (selected === "appointments") {
          row.append(contactLink("Enviar lembrete", record.whatsapp, messageText("Lembrete", text)));
          if (record.status === "agendado") {
            row.append(contactLink("Enviar confirmação", record.whatsapp, messageText("Confirmação", text)));
          }
        } else row.append(contactLink("Contatar cliente", record.whatsapp, text));
      }
      const detail=el("dialog",undefined,"record-dialog");
      detail.setAttribute("aria-label","Detalhes de "+record.nome);
      const close=button("Fechar",()=>detail.close());
      close.className="dialog-close";
      const dialogHeader=add(el("div",undefined,"record-header"),el("h2",record.nome),close);
      const information=[record.codigo,statusName(record.status),record.modalidade,record.data,record.horario,
        record.profissional,record.marca,record.modelo,record.servico].filter(Boolean);
      const related=record.whatsapp ? peers.filter(item=>item.codigo!==record.codigo && item.whatsapp===record.whatsapp) : [];
      detail.append(dialogHeader,el("p",information.join(" · ")));
      if(record.problema)detail.append(el("p",record.problema));
      for(const [label,value] of fields)detail.append(el("p",label+" · "+value));
      if(address)detail.append(el("p",address));
      if(record.observacoes)detail.append(el("p",record.observacoes));
      if(record.itens?.length)detail.append(add(el("ul"),...record.itens.map(item=>el("li",
        [item.quantidade+" × "+item.produto,...(item.variacoes||[]),...(item.adicionais||[]),item.observacao].filter(Boolean).join(" · ")))));
      if(related.length)detail.append(el("h3","Histórico deste módulo"),
        add(el("ul"),...related.slice(0,8).map(item=>el("li",item.codigo+" · "+statusName(item.status)))));
      const open=button("Ver detalhes",()=>{
        if(actions.childElementCount)detail.append(actions);
        detail.showModal();
      });
      open.className="record-open";
      detail.addEventListener("close",()=>{if(actions.childElementCount)row.insertBefore(actions,open);});
      row.append(open,detail);
      return row;
    }

    async function show(selected) {
      module = selected;
      const view = beginView();
      content.replaceChildren(el("h1", labels[selected] || "Catálogo"),el("p","Carregando registros…","panel-loading"));
      try {
        const data = p.mode === "preview" ? {
          registros:state.records.filter(record => record.module === selected),
          equipe:state.professionals, pausado:source.paused
        } : await api("painel?module=" + encodeURIComponent(selected));
        if (view !== viewRevision) return;
        content.querySelector(".panel-loading")?.remove();
        const board=p.panel?.recordStyle === "columns" || (!p.panel?.recordStyle && selected==="orders");
        const list = el("div", undefined, board && selected!=="appointments" ? "record-board" :
          p.panel?.recordStyle === "list" ? "record-list" : "grid");
        const filter = input(content,"filter","Buscar por nome ou código");
        filter.required = false;
        const indicators = el("div",undefined,"panel-indicators");
        if (p.panel?.showIndicators !== false) content.append(indicators);
        let records = data.registros || [];
        function rows(next) {
          records = next.registros || [];
          const counts = Object.entries(records.reduce((acc,row) => {acc[row.status]=(acc[row.status]||0)+1;return acc;},{}));
          indicators.replaceChildren(...[["Total",records.length],...counts.map(([key,value])=>[statusName(key),value])]
            .map(([label,value])=>add(el("div",undefined,"panel-metric"),el("span",label),el("strong",String(value)))));
          const columns = new Map();
          list.replaceChildren();
          if (selected !== "appointments" && board) {
            for (const [key,value] of counts) {
              const column=add(el("div",undefined,"record-column"),el("h3",statusName(key)+" · "+value));
              columns.set(key,column);
              list.append(column);
            }
          }
          if(!records.length)list.append(el("p","Nenhum registro nesta área.","panel-empty"));
          for (const item of records) (columns.get(item.status) || list).append(drawRecord(item, selected, next.transicoes, records));
        }
        if (selected === "orders") {
          content.append(button(data.pausado ? "Retomar pedidos" : "Pausar pedidos", async () => {
            if(!mayNavigate())return;
            try {
              if (p.mode === "dynamic") await api("painel",{acao:"pausar",module:selected,pausado:!data.pausado});
              else source.paused = !data.pausado;
              await show(selected);
            } catch (error) { status.textContent = error.message; }
          }));
        }
        const manual = add(el("details"),el("summary","Registrar atendimento"),requestForm(selected,()=>show(selected)));
        if (selected === "appointments") {
          filter.value = agendaFilters.search;
          const team = data.equipe || [];
          const date = input(content,"day","Data da agenda","date");
          date.value = agendaFilters.date;
          const shift=days=>{
            const point=new Date((date.value || businessDate())+"T12:00:00Z");
            point.setUTCDate(point.getUTCDate()+days);
            date.value=point.toISOString().slice(0,10);
            date.dispatchEvent(new Event("change"));
          };
          const navigation=add(el("div",undefined,"agenda-navigation"),
            button("‹",()=>shift(agendaFilters.period==="week"?-7:-1)), date.parentElement,
            button("›",()=>shift(agendaFilters.period==="week"?7:1)));
          navigation.firstElementChild.setAttribute("aria-label","Período anterior");
          navigation.lastElementChild.setAttribute("aria-label","Próximo período");
          content.append(navigation);
          const period = input(content,"period","Período","text",[["day","Diário"],["week","Semanal"]]);
          period.value = agendaFilters.period;
          const professional = input(content,"staff","Profissional","text",[["","Todos"],...team.map(person=>[person.id,person.name])]);
          professional.value = team.some(person => person.id === agendaFilters.professional) ? agendaFilters.professional : "";
          const timeline = el("div", undefined, "agenda-scroll");
          timeline.tabIndex = 0;
          timeline.setAttribute("role","region");
          timeline.setAttribute("aria-label","Grade de horários por profissional");
          const blocks = el("details");
          blocks.append(el("summary","Bloqueios de horários"));
          const form = el("form");
          input(form,"profissional","Profissional","text",team.map(person=>[person.id,person.name]));
          input(form,"data","Data","date").value = date.value;
          input(form,"inicio","Início","time");
          input(form,"fim","Fim","time");
          form.append(el("button","Bloquear"));
          const closures = [...(data.bloqueios || (source.previewBlocks ||= []))];
          form.onsubmit = async event => {
            event.preventDefault();
            try {
              const detail = Object.fromEntries(new FormData(form));
              if (p.mode === "dynamic") await api("painel",{...detail,module:selected,acao:"bloquear"});
              else {
                const start = timeMinutes(detail.inicio), end = timeMinutes(detail.fim);
                if (start >= end) throw new Error("O fim do bloqueio deve ser posterior ao início.");
                source.previewBlocks.push({ref:String(Date.now()), start, end, professional:detail.profissional,
                  day:detail.data, intervalo:detail.inicio+"–"+detail.fim});
              }
              await show(selected);
            } catch (error) { status.textContent=error.message; }
          };
          for (const block of closures) blocks.append(button("Liberar " + block.day + " " + block.intervalo, async () => {
            try {
              if (p.mode === "dynamic") await api("painel",{module:selected,acao:"desbloquear",codigo:block.ref});
              else source.previewBlocks = source.previewBlocks.filter(item => item.ref !== block.ref);
              await show(selected);
            } catch (error) { status.textContent = error.message; }
          }));
          add(content, manual, add(blocks,form), timeline, el("h2","Registros da agenda"), list);
          rows({...data, registros:[...records].sort((a,b)=>((a.data||"")+(a.horario||"")).localeCompare((b.data||"")+(b.horario||"")))});
          const refresh = () => {
            Object.assign(agendaFilters,{date:date.value || source.today || businessDate(), period:period.value,
              professional:professional.value, search:filter.value});
            const days = Array.from({length:period.value === "week" ? 7 : 1}, (_, index) => {
              const point = new Date(agendaFilters.date + "T12:00:00Z");
              point.setUTCDate(point.getUTCDate() + index);
              return point.toISOString().slice(0,10);
            });
            const displayed = records.filter(item => days.includes(item.data) &&
              (!professional.value || item.profissional_id === professional.value) &&
              (item.nome + " " + item.codigo).toLowerCase().includes(filter.value.toLowerCase()));
            const refs = new Set(displayed.map(item => item.codigo));
            for (const row of list.querySelectorAll("article")) row.hidden = !refs.has(row.dataset.ref);
            const staff = team.filter(person => !professional.value || person.id === professional.value);
            agendaGrid(timeline, staff, days, displayed, closures, ref => {
              const card = [...list.querySelectorAll("article")].find(row => row.dataset.ref === ref);
              card?.querySelector(".record-open").click();
            });
          };
          filter.oninput = date.onchange = period.onchange = professional.onchange = refresh;
          refresh();
        } else {
          add(content, manual, list);
          const statuses=selected==="orders" ? input(content,"record_status","Status","text",[
            ["","Todos"],...["novo","preparo","pronto","entrega","concluido","cancelado"].map(value=>[value,statusName(value)])
          ]) : null;
          if(statuses){statuses.required=false;content.insertBefore(statuses.parentElement,manual);}
          const applyFilter = () => {
            for (const row of list.querySelectorAll("article")) row.hidden = !row.dataset.search.includes(filter.value.toLowerCase())
              || Boolean(statuses?.value && row.dataset.status!==statuses.value);
            for(const column of list.querySelectorAll(".record-column")){
              column.hidden=Boolean((filter.value || statuses?.value) && !column.querySelector("article:not([hidden])"));
            }
          };
          filter.oninput = applyFilter;
          if(statuses)statuses.onchange=applyFilter;
          rows(data);
          if (selected === "orders") {
            let deferred;
            updateActiveOrders = next => {
              const dialog=list.querySelector("dialog[open]");
              if (!dialog) { rows(next); applyFilter(); return; }
              if (!deferred) dialog.addEventListener("close",()=>{
                if (view===viewRevision && deferred) { rows(deferred); applyFilter(); }
                deferred=null;
              },{once:true});
              deferred=next;
            };
          }
        }
      } catch (error) { if (view === viewRevision) status.textContent = error.message; }
    }
    const menu = [...new Set([...(p.panel?.menu || []),...p.modules])];
    for (const key of menu.filter(key => labels[key] && p.modules.includes(key))) nav.append(moduleButton(labels[key],key,()=>show(key)));
    nav.append(moduleButton("Catálogo","catalog",catalogEditor));
    if (p.modules.includes("customers")) nav.append(moduleButton("Clientes","customers",customersView));
    if (p.modules.some(key => ["appointments","orders"].includes(key))) nav.append(moduleButton("Operação","configuration",operationView));
    async function customersView() {
      beginView();
      content.replaceChildren(el("h1","Clientes"));
      const query = input(content,"q","Pesquisar clientes"); query.required=false;
      const form = el("form");
      input(form,"nome","Nome"); input(form,"whatsapp","WhatsApp","tel"); form.append(el("button","Cadastrar"));
      const list = el("div",undefined,"grid");
      add(content,form,list);
      const refresh = async () => {
        try {
          const response = p.mode === "preview" ? {clientes:state.customers||[]} : await api("clientes?q="+encodeURIComponent(query.value));
          list.replaceChildren(...response.clientes.map(person=>add(el("article"),el("h3",person.nome),el("p",person.whatsapp),
            ...(person.historico||[]).map(r=>el("p",r.codigo+" · "+r.tipo+" · "+r.status)))));
        } catch (error) { status.textContent=error.message; }
      };
      query.oninput = refresh;
      form.onsubmit = async event => {
        event.preventDefault();
        try {
          const identity=Object.fromEntries(new FormData(form));
          if (p.mode === "preview") (state.customers ||= []).push(identity);
          else await api("clientes",identity);
          form.reset(); await refresh();
        } catch (error) { status.textContent=error.message; }
      };
      await refresh();
    }
    async function operationView() {
      const view = beginView();
      const config = p.mode === "preview" ? source : await api("operacao");
      if (view !== viewRevision) return;
      content.replaceChildren(el("h1","Configurações operacionais"));
      const form = el("form");
      let schedule;
      let originalSchedule;
      if (p.modules.includes("appointments")) {
        input(form,"confirmation","Confirmação","text",[["automatic","Automática"],["manual","Manual"]]).value=config.confirmation||"automatic";
        input(form,"hold_minutes","Reserva temporária em minutos","number").value=config.hold_minutes||30;
      }
      if (p.modules.includes("orders")) {
        input(form,"fee","Taxa de entrega em centavos","number").value=config.fee||0;
        input(form,"order_accept","Aceitação de pedidos","text",[["manual","Manual"],["automatic","Automática"]]).value=config.order_accept||"manual";
        schedule = NexoraControls.scheduleEditor(config.order_schedule ?? config.schedule);
        originalSchedule = JSON.stringify(schedule.value());
        form.append(schedule.element);
      }
      form.append(el("button","Salvar"));
      form.onsubmit = async event => {
        event.preventDefault();
        const data=Object.fromEntries(new FormData(form));
        if (schedule) {
          for (const control of schedule.element.querySelectorAll("input")) delete data[control.name];
          const periods = schedule.value();
          if (JSON.stringify(periods) !== originalSchedule) data.order_schedule = periods;
        }
        for (const key of ["hold_minutes","fee"]) if (key in data) data[key]=Number(data[key]);
        try {
          if (p.mode === "preview") Object.assign(source,data); else await api("operacao",data);
          if (data.order_schedule) originalSchedule = JSON.stringify(data.order_schedule);
          status.textContent="Configurações salvas.";
        } catch (error) { status.textContent=error.message; }
      };
      content.append(form);
      if (p.modules.includes("appointments")) {
        const team=config.professionals || [];
        const blank=() => ({name:"",id:globalThis.crypto?.randomUUID?.() || Date.now().toString(36),items:[],schedule:{},available:true});
        for (const [index,person] of [...team,blank()].entries()) {
          if (index===10) break;
          const editor=el("form");
          input(editor,"name","Nome do profissional").value=person.name;
          const available=input(editor,"available","Disponível","checkbox");
          available.checked=person.available!==false; available.required=false;
          for (const item of state.items) {
            const service=input(editor,"service:"+item.id,item.name,"checkbox");
            service.checked=person.items.includes(item.id); service.required=false;
          }
          for (const [day,label] of ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].entries()) {
            for (let part=0;part<2;part++) {
              const [start,end]=(person.schedule?.[day]?.[part]||"").split("-");
              for (const [edge,value] of [["início",start],["fim",end]]) {
                const time=input(editor,day+":"+part+":"+edge,label+" "+edge+" "+(part+1),"time");
                time.required=false; time.value=value||"";
              }
            }
          }
          editor.append(el("button",person.name?"Salvar profissional":"Adicionar profissional"));
          editor.onsubmit=async event=>{
            event.preventDefault();
            const values=Object.fromEntries(new FormData(editor));
            const schedule={};
            for (let day=0;day<7;day++) for (let part=0;part<2;part++) {
              const start=values[day+":"+part+":início"], end=values[day+":"+part+":fim"];
              if (start && end) (schedule[day]||=[]).push(start+"-"+end);
            }
            const updated={...person,name:values.name,available:values.available==="on",schedule,
              items:Object.keys(values).filter(key=>key.startsWith("service:")).map(key=>key.slice(8))};
            const next=[...team]; next[index]=updated;
            try {
              if (p.mode==="preview") source.professionals=next; else await api("operacao",{professionals:next});
              state.professionals=next.filter(person=>person.available);
              await operationView();
            } catch (error) { status.textContent=error.message; }
          };
          content.append(editor);
        }
      }
    }
    if (p.mode !== "preview") {
      const themes=["","light","dark"];
      const themeLabels=["Tema claro","Tema escuro","Tema do projeto"];
      let panelTheme=0;
      const toggleTheme=button(themeLabels[0],()=>{
        panelTheme=(panelTheme+1)%themes.length;
        document.body.dataset.panelTheme=themes[panelTheme];
        toggleTheme.textContent=themeLabels[panelTheme];
      });
      nav.append(toggleTheme);
      if (p.modules.includes("orders")) {
        nav.append(button("Alternar aviso sonoro", async () => {
          if (!audio) { audio = new AudioContext(); await audio.resume(); }
          else if (audio.state === "running") await audio.suspend();
          else await audio.resume();
          alert.textContent = audio.state === "running" ? "Aviso sonoro ligado." : "Aviso sonoro desligado.";
        }));
        await pollOrders();
        polling = setInterval(pollOrders,12000);
      }
      nav.append(button("Sair", async () => {
        if(!mayNavigate())return;
        await api("painel", {acao:"sair"});
        clearInterval(polling);
        if (audio) await audio.close();
        state.authenticated = false;
        await renderPanel();
      }));
    }
    async function catalogEditor() {
      const view = beginView();
      content.replaceChildren(el("h1","Catálogo"));
      const data = p.mode === "preview" ? {items:state.items} : await api("catalogo");
      if (view !== viewRevision) return;
      if (p.mode === "dynamic") {
        const categoryPanel=add(el("details"),el("summary","Categorias"));
        for (const category of [...data.categories,{id:"",name:""}]) {
          const form=el("form");
          input(form,"category","Categoria").value=category.name;
          form.append(el("button",category.id ? "Salvar categoria" : "Adicionar categoria"));
          const action=async payload=>{
            try {await api("categorias",{id:category.id,...payload}); await catalogEditor();}
            catch(error) {form.append(el("p",error.message));}
          };
          form.onsubmit=event=>{event.preventDefault();action({name:form.elements.category.value});};
          if (category.id) form.append(button("Subir",()=>action({move:-1})),button("Descer",()=>action({move:1})),
            button("Remover categoria",()=>{if(confirmAction("Remover esta categoria?"))return action({remove:true});}));
          categoryPanel.append(form);
        }
        content.append(categoryPanel);
      }
      let first=true;
      for (const item of [...data.items, {id:"",name:"",available:true}]) {
        const form = el("form");
        const label=add(el("summary",undefined,"inventory-summary"),
          visual(item.image,item.name,"inventory-image"),
          add(el("span"),el("strong",item.name || "Novo produto ou serviço"),
            el("small",[item.category,item.id ? money(item.cents) : "",item.id ? (item.available ? "Disponível" : "Indisponível") : ""].filter(Boolean).join(" · "))));
        const card=add(el("details",undefined,"inventory-card"),label,form);
        card.open=first;
        first=false;
        input(form,"name","Nome").value = item.name;
        const price = input(form,"cents","Preço em centavos","number"); price.required = false; price.value = item.cents ?? "";
        const duration = input(form,"duration","Duração em minutos","number"); duration.required = false; duration.value = item.duration ?? "";
        const category = p.mode === "dynamic"
          ? input(form,"category_id","Categoria","text",[["","Sem categoria"],...data.categories.map(c=>[c.id,c.name])])
          : input(form,"category","Categoria");
        category.required = false;
        category.value = (p.mode === "dynamic" ? item.category_id : item.category) || "";
        for (const [key,label] of [["description","Descrição"],["image","Imagem (URL)"]]) {
          const field = input(form,key,label); field.required = false; field.value = item[key] || "";
        }
        input(form,"available","Disponível","text",[["1","Sim"],["0","Não"]]).value = item.available ? "1" : "0";
        form.append(el("button", item.id ? "Salvar" : "Adicionar"));
        form.onsubmit = async event => {
          event.preventDefault();
          const row = Object.fromEntries(new FormData(form));
          row.id = item.id;
          row.available = row.available === "1";
          row.cents = row.cents === "" ? null : Number(row.cents);
          row.duration = row.duration === "" ? null : Number(row.duration);
          try {
            if (row.upload.size) {
              if (row.upload.size > 4_000_000) throw new Error("A imagem ultrapassa 4 MB.");
              row.image = await new Promise((resolve,reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(row.upload);
              });
            }
            delete row.upload;
            if (p.mode === "preview") {
              row.id ||= "mock-" + Date.now();
              state.items = [...state.items.filter(i => i.id !== row.id), row];
            } else await api("catalogo", row);
            await catalogEditor();
          } catch (error) { form.append(el("p", error.message)); }
        };
        const upload = input(form,"upload","Carregar imagem","file");
        upload.required=false;
        upload.accept="image/png,image/jpeg,image/gif,image/webp";
        if (item.id) form.append(button("Remover", async () => {
          if(!confirmAction("Remover este item do catálogo?"))return;
          try {
            if (p.mode === "preview") state.items = state.items.filter(i => i.id !== item.id);
            else await api("catalogo", {id:item.id, remove:true});
            await catalogEditor();
          } catch (error) { form.append(el("p", error.message)); }
        }));
        content.append(card);
      }
    }
    if (module) await show(module); else await catalogEditor();
  }
  async function start() {
    applyTheme();
    if (p.mode === "dynamic" && !panel) source = await api("catalogo");
    state.items = source.items || [];
    state.professionals = source.professionals || [];
    if (panel && p.mode === "dynamic") {
      source = await api("catalogo");
      state.items = source.items || [];
      state.professionals = source.professionals || [];
      const session = await api("sessao");
      state.authenticated = session.authenticated;
      state.csrf = session.csrf;
    }
    if (panel) await renderPanel(); else renderPublic();
  }
  start().catch(error => root.replaceChildren(el("p", error.message)));
})();
