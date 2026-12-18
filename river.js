const areas = [...document.querySelectorAll(".areas details")];
const contours = document.querySelector("#contours");
const hero = document.querySelector(".hero");
const canvas = document.querySelector("#river");
const context = canvas.getContext("2d");
const motionButton = document.querySelector(".motion");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia("(max-width: 760px)");
let paused = reduced.matches;

// The same set of cross-sections takes a different shape for each practice.
const rings = Array.from({length: 58}, (_, index) => {
  const ring = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
  ring.setAttribute("opacity", .4 + .5 * index / 58);
  contours.append(ring);
  return ring;
});

function drawFocus(choice) {
  rings.forEach((ring, i) => {
    const t = i / (rings.length - 1);
    const angle = Math.PI * t;
    const shapes = [
      [230*t-115, 22*Math.sin(2*angle), 46, 94, 75*t-37],
      [185*t-95, 48-96*t, 36+48*t, 40+48*t, 180*t],
      [200*t-100, 0, 50+20*Math.cos(6*angle), 97, 18],
      [94*Math.cos(2*angle), 42*Math.sin(2*angle), 75, 37, 360*t]
    ];
    const [x,y,rx,ry,rotation] = shapes[choice];
    ring.setAttribute("rx",rx);
    ring.setAttribute("ry",ry);
    ring.setAttribute("transform","translate("+x+" "+y+") rotate("+rotation+")");
  });
  if (!paused) contours.animate([{opacity:.1},{opacity:1}],{duration:550});
}

function selectArea(area) {
  areas.forEach(item => { item.open = item === area; });
  drawFocus(areas.indexOf(area));
}

// Repeat only the visible rows so the last step flows back to the first.
function prepareRoles(area) {
  const list = area.querySelector(".roles ul");
  const count = list.children.length;
  const viewport = document.createElement("div");
  list.before(viewport);
  viewport.append(list);
  const copies = [...list.children].slice(0,3).map(item => {
    const copy = item.cloneNode(true);
    copy.setAttribute("aria-hidden","true");
    list.append(copy);
    return copy;
  });
  let timer;
  let visible = false;
  let index = 0;
  function position() {
    list.style.transform = "translateY(calc(-" + index + " * var(--row)))";
  }
  function advance() {
    const before = list.style.transform;
    index++;
    position();
    const after = list.style.transform;
    if (index === count) {
      index = 0;
      position();
    }
    list.animate([{transform:before},{transform:after}],{
      duration:680, easing:"cubic-bezier(.22,.8,.25,1)"
    });
  }
  function update() {
    clearInterval(timer);
    if (!area.open || reduced.matches) {
      list.getAnimations().forEach(animation => animation.cancel());
      index = 0;
    }
    viewport.classList.toggle("window",!reduced.matches);
    copies.forEach(copy => { copy.style.display = reduced.matches ? "none" : ""; });
    position();
    if (visible && area.open && !document.hidden && !reduced.matches) {
      timer = setInterval(advance,2800);
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(viewport);
  area.addEventListener("toggle",update);
  document.addEventListener("visibilitychange",update);
  reduced.addEventListener("change",update);
  update();
}
areas.forEach(area => {
  prepareRoles(area);
  area.addEventListener("toggle", () => {
    if (area.open) selectArea(area);
  });
});
function followHash() {
  const target = areas.find(area => "#" + area.id === location.hash);
  if (target) selectArea(target);
}
document.querySelectorAll(".sector-links a").forEach(link => {
  link.addEventListener("click", () => selectArea(document.querySelector(link.hash)));
});
window.addEventListener("hashchange",followHash);
drawFocus(0);
followHash();

let width, height, gradient, offset, amplitude;
let time = 0, last = 0, frame = 0, onScreen = true;
let pointer = 0, targetPointer = 0;
const samples = 164;
const spine = new Float32Array(samples + 1);
const twist = new Float32Array(samples + 1);
const spread = new Float32Array(samples + 1);
const clamp = n => Math.max(0, Math.min(1, n));

function resize() {
  width = hero.clientWidth;
  height = hero.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2, 2400 / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale,0,0,scale,0,0);
  const actions = document.querySelector(".actions").getBoundingClientRect().bottom;
  const rail = document.querySelector(".sectors").getBoundingClientRect().top;
  // Anchor the narrow part in the space between the actions and the focus links.
  offset = (actions+rail)/2 - hero.getBoundingClientRect().top;
  amplitude = Math.max(40,(rail-actions)*.43);
  gradient = context.createLinearGradient(0,0,width,0);
  const stops = mobile.matches ? [0,.24,.45,.67,.84,1] : [0,.36,.58,.74,.86,1];
  const colors = ["#214b99","#246afe","#32cfff","#496bff","#9752fe","#fb5abb"];
  stops.forEach((stop, i) => gradient.addColorStop(stop,colors[i]));
  drawRiver();
}

function drawRiver() {
  const small = mobile.matches;
  const scroll = paused ? 0 : clamp(window.scrollY / height);
  const phase = time + 4*scroll;
  context.clearRect(0,0,width,height);
  context.globalCompositeOperation = "lighter";
  context.strokeStyle = gradient;
  // Compute the centerline and twist once per horizontal sample for all strands.
  for (let j=0; j<=samples; j++) {
    const x = j/samples;
    const t = clamp((x-.39)/.43);
    const lift = t*t*(3-2*t);
    const wave = Math.sin(7.8*x + .7*Math.sin(phase) - .7);
    const peak = .38 + .062*Math.sin(phase*.64) + pointer*.065;
    const high = height*(peak + .09*Math.sin(11*x + phase*.53) + .09*(x-.81));
    const low = offset + amplitude*.42*wave;
    const mix = small ? 0 : lift;
    // Let the river linger as the headline scrolls away, clear of the focus links.
    spine[j] = low + mix*(high-low) + scroll*amplitude*(.16 + mix*.7);
    spread[j] = small ? amplitude*.57 : amplitude*.42 + mix*(height*.185 - amplitude*.42);
    twist[j] = x*8.6 + 1.45 + .63*Math.sin(phase*.66) + scroll*3.6;
  }
  for (let i=0; i<=116; i++) {
    const u = i/58-1;
    context.lineWidth = i%12 === 0 ? 1.2 : .78;
    context.globalAlpha = .205 + .28*u**4;
    context.beginPath();
    for (let j=0; j<=samples; j++) {
      const k = twist[j];
      const shift = u*Math.sin(k) + .69*(u*u-.4)*Math.cos(k)
                  + .13*Math.sin(4*u+1.4*k+phase*.6);
      context.lineTo(width*j/samples, spine[j]+spread[j]*shift);
    }
    context.stroke();
  }
}
function animate(now) {
  frame = 0;
  if (paused || !onScreen || document.hidden) return;
  if (now-last >= 32) {
    time += Math.min(60,now-last)*.00054;
    last = now;
    pointer += (targetPointer-pointer)*.075;
    drawRiver();
  }
  frame = requestAnimationFrame(animate);
}
function resume() {
  if (!frame && onScreen && !paused) frame = requestAnimationFrame(animate);
}
function setPaused(value) {
  paused = value;
  motionButton.classList.toggle("paused",paused);
  motionButton.setAttribute("aria-label",paused ? "Play river animation" : "Pause river animation");
  resume();
}
if (context) {
  resize();
  new ResizeObserver(resize).observe(hero);
  document.fonts.ready.then(resize);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    resume();
  }).observe(hero);
  hero.addEventListener("pointermove",event => {
    if (event.pointerType === "mouse") targetPointer = 2*event.clientY/window.innerHeight-1;
  });
  hero.addEventListener("pointerleave",() => { targetPointer = 0; });
  document.addEventListener("visibilitychange",resume);
  motionButton.hidden = false;
  motionButton.addEventListener("click",() => setPaused(!paused));
  reduced.addEventListener("change",() => setPaused(reduced.matches));
  setPaused(paused);
}

// Use native scrolling throughout. Measure stationary parents before moving their
// children so anchor destinations and the next frame's measurements stay stable.
function setupScrollMotion() {
  const headline = document.querySelector("#headline");
  const drawing = document.querySelector(".drawing");
  const sections = [
    document.querySelector(".figure"),
    ...areas,
    document.querySelector(".bio"),
    document.querySelector(".contact .wrap")
  ];
  const targets = sections.map(section => section.querySelector("summary, h2"));
  let pending = false;

  function renderScroll() {
    pending = false;
    if (reduced.matches) {
      for (const element of [headline, drawing, ...targets]) {
        element.style.removeProperty("transform");
        element.style.removeProperty("opacity");
      }
      return;
    }

    const viewport = window.innerHeight;
    const progress = clamp(Math.max(0,window.scrollY) / hero.clientHeight);
    const tops = sections.map(section => section.getBoundingClientRect().top);
    const figure = drawing.getBoundingClientRect();
    const drift = clamp((viewport - (figure.top + figure.height/2)) / viewport);
    headline.style.transform = "translateY(" + (-progress*65) + "px)";

    for (let i = 0; i < targets.length; i++) {
      const entered = clamp((viewport - tops[i]) / (viewport*.33));
      const remaining = (1-entered)**2;
      targets[i].style.transform = "translateY(" + remaining*(mobile.matches ? 26 : 42) + "px)";
      targets[i].style.opacity = 1 - .85*remaining;
    }

    if (!mobile.matches) {
      drawing.style.transform = "rotate(" + (drift-.5)*54 + "deg) scale(" + (.84 + drift*.22) + ")";
    }
  }

  function schedule() {
    if (pending || reduced.matches) return;
    pending = true;
    requestAnimationFrame(renderScroll);
  }
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule);
  window.addEventListener("pageshow",schedule);
  reduced.addEventListener("change",renderScroll);
  new ResizeObserver(schedule).observe(document.querySelector("main"));
  renderScroll();
}
setupScrollMotion();
