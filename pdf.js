"use strict";
/* PDF — un petit fabricant de PDF sans bibliothèque (pages A4, Helvetica, traits et aplats), et le récapitulatif
 * des séances à envoyer à un coach. Tout se fabrique sur le téléphone : rien ne passe par un serveur.
 * Les polices standard du PDF ne connaissent que l'alphabet latin courant (Windows-1252) : le reste est remplacé. */

// Largeurs des caractères 32 à 126 (millièmes de la taille), Helvetica puis Helvetica gras
const LARG_HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667,
  944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const LARG_HELV_G = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667,
  944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556,
  333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const CP1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
const REMPLACE_PDF = { "−": "-", "≈": "~", "→": "->", " ": " ", " ": " ", " ": " ", "‑": "-", "­": "" };
// Un texte en octets Windows-1252 (un caractère par octet, dans une chaîne)
const enWin = s => [...String(s ?? "")].map(c => REMPLACE_PDF[c] ?? c).join("").split("").map(c => {
  const k = c.charCodeAt(0);
  if (k < 128 || (k >= 0xa0 && k <= 0xff)) return c;
  if (CP1252[k]) return String.fromCharCode(CP1252[k]);
  const b = c.normalize("NFD")[0];
  return b && b.charCodeAt(0) < 128 ? b : "?";
}).join("");
const largChar = (k, gras) => {
  const t = gras ? LARG_HELV_G : LARG_HELV;
  if (k >= 32 && k <= 126) return t[k - 32];
  const sp = { 0x80: 556, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000, 0x8c: 1000, 0x9c: 944, 0xa0: 278, 0xab: 556, 0xbb: 556, 0xb0: 400, 0xd7: 584 }[k];
  if (sp) return sp;
  // Une lettre accentuée a la largeur de sa lettre de base
  const b = String.fromCharCode(k).normalize("NFD").charCodeAt(0);
  return b >= 32 && b <= 126 ? t[b - 32] : 556;
};

function nouveauPdf(titre) {
  const W = 595.28, H = 841.89, pages = [];
  let flux = null;
  const f = v => Math.round(v * 100) / 100;
  const couleur = c => (c || [0, 0, 0]).map(x => f(x / 255)).join(" ");
  const echappe = s => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const largeur = (s, taille, gras) => [...enWin(s)].reduce((a, c) => a + largChar(c.charCodeAt(0), gras), 0) * taille / 1000;
  return {
    W, H, largeur,
    page() { flux = []; pages.push(flux); },
    // y se compte depuis le haut de la page, à la ligne de base du texte
    texte(x, y, s, o = {}) {
      const t = o.taille || 10, xx = o.aDroite ? x - largeur(s, t, o.gras) : o.centre ? x - largeur(s, t, o.gras) / 2 : x;
      flux.push("BT " + couleur(o.couleur) + " rg /" + (o.gras ? "F2" : "F1") + " " + t + " Tf " + f(xx) + " " + f(H - y) + " Td (" + echappe(enWin(s)) + ") Tj ET");
    },
    trait(x1, y1, x2, y2, o = {}) { flux.push(couleur(o.couleur || [210, 210, 210]) + " RG " + (o.ep || .5) + " w " + f(x1) + " " + f(H - y1) + " m " + f(x2) + " " + f(H - y2) + " l S"); },
    rect(x, y, w, hh, c) { flux.push(couleur(c) + " rg " + f(x) + " " + f(H - y - hh) + " " + f(w) + " " + f(hh) + " re f"); },
    // Coupe un texte en lignes qui tiennent dans « max » points
    couper(s, max, taille, gras) {
      const lignes = [];
      let l = "";
      for (const m of String(s ?? "").split(" ")) {
        const essai = l ? l + " " + m : m;
        if (!l || largeur(essai, taille, gras) <= max) l = essai; else { lignes.push(l); l = m; }
      }
      if (l) lignes.push(l);
      return lignes.length ? lignes : [""];
    },
    // Pour écrire sur chaque page une fois le document fini (numéros de page)
    chaquePage(fn) { pages.forEach((fl, i) => { flux = fl; fn(i, pages.length); }); },
    octets() {
      const objs = ["<< /Type /Catalog /Pages 2 0 R >>", null,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        "<< /Title (" + echappe(enWin(titre || "Document")) + ") /Producer (Enso) >>"];
      const kids = pages.map(fl => {
        const c = fl.join("\n");
        objs.push("<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream");
        objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (objs.length) + " 0 R >>");
        return objs.length;
      });
      objs[1] = "<< /Type /Pages /Kids [" + kids.map(k => k + " 0 R").join(" ") + "] /Count " + kids.length + " >>";
      let s = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
      const pos = [];
      objs.forEach((o, i) => { pos.push(s.length); s += (i + 1) + " 0 obj\n" + o + "\nendobj\n"; });
      const xref = s.length;
      s += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("");
      s += "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R /Info 5 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
      const b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
      return b;
    },
  };
}

/* LE RÉCAPITULATIF DES SÉANCES — la synthèse, la progression par exercice, puis chaque séance, jour par jour */
const dateAnnee = iso => { const t = dateDe(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const dateCourteAnnee = iso => dateDe(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
// Les séries d'un exercice : celles notées une par une, sinon « séries × répétitions » à la même charge
const seriesExo = e => e.setsDetail?.length ? e.setsDetail : Array.from({ length: e.sets || 0 }, () => ({ w: e.weight, r: e.reps }));
const serieTexte = s => (s.w > 0 ? nb(s.w, 2) : "pdc") + "×" + (s.r || 0);
const serieKg = s => (s.w > 0 ? nb(s.w, 2) + " kg" : "pdc") + " × " + (s.r || 0);
const meilleureSerie = e => seriesExo(e).reduce((a, x) => !a || maxEstime(x.w, x.r) > maxEstime(a.w, a.r) ? x : a, null);
// Durée d'une séance de muscu, si elle a été ouverte et fermée le même jour (sinon on ne l'affiche pas)
const dureeMuscu = l => l.startedAt && l.endedAt && l.endedAt > l.startedAt && l.endedAt - l.startedAt < 4 * 3600000 ? Math.round((l.endedAt - l.startedAt) / 60000) : null;

function seancesPeriode(debut, fin) {
  const dans = l => l.dateISO >= debut && l.dateISO <= fin;
  const salle = DB.get("sport-logs").filter(l => dans(l) && (l.exercices || []).some(e => seriesDe(e) > 0)).map(l => ({ ...l, _t: "s" }));
  const maison = DB.get("maison-logs").filter(l => dans(l) && (l.exercices || []).some(e => e.tours > 0)).map(l => ({ ...l, _t: "m" }));
  const nages = DB.get("natation-logs").filter(l => dans(l) && l.distance > 0).map(l => ({ ...l, _t: "n" }));
  const cardio = sortiesPolar().filter(s => dans(s) && ["course", "velo"].includes(familleSortie(s)) && !logDeSortie(s)).map(s => ({ ...s, _t: "c" }));
  const tout = [...salle, ...maison, ...nages, ...cardio].sort((a, b) => a.dateISO.localeCompare(b.dateISO) || (a.startedAt || 0) - (b.startedAt || 0));
  return { salle, maison, nages, cardio, tout };
}
function progressionExos(salle) {
  const par = {};
  salle.forEach(l => (l.exercices || []).forEach(e => { if (seriesDe(e) > 0) (par[e.nom] = par[e.nom] || []).push({ d: l.dateISO, e }); }));
  return Object.entries(par).map(([nom, l]) => {
    l.sort((a, b) => a.d.localeCompare(b.d));
    const a = l[0], z = l[l.length - 1];
    return { nom, n: l.length, d0: a.d, d1: z.d, s0: meilleureSerie(a.e), s1: meilleureSerie(z.e), m0: meilleurMax(a.e), m1: meilleurMax(z.e) };
  }).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom));
}

function pdfSeances(debut, fin) {
  const NOIR = [25, 25, 25], GRIS = [115, 115, 115], FOND = [238, 238, 238], ACCENT = [230, 85, 40];
  const pdf = nouveauPdf("Récapitulatif d'entraînement"), M = 40, L = pdf.W - 2 * M, BAS = pdf.H - M - 18;
  const d = seancesPeriode(debut, fin), auj = aujourdhui();
  let y = 0;
  const page = () => { pdf.page(); y = M + 10; };
  const place = hh => { if (y + hh > BAS) page(); };
  const ligne = (s, o = {}) => { const t = o.taille || 10; pdf.couper(s, o.max || L, t, o.gras).forEach(x => { place(t + 4); pdf.texte(o.x || M, y + t, x, o); y += t + 4; }); };
  const titreSection = s => { place(40); y += 10; pdf.texte(M, y + 13, s, { taille: 13, gras: true, couleur: ACCENT }); y += 20; pdf.trait(M, y, M + L, y, { couleur: ACCENT, ep: 1 }); y += 8; };

  page();
  // 1. En-tête et synthèse
  pdf.texte(M, y + 20, "Récapitulatif d'entraînement", { taille: 20, gras: true, couleur: NOIR }); y += 30;
  pdf.texte(M, y + 11, "Du " + dateCourteAnnee(debut) + " au " + dateCourteAnnee(fin) + " · fait le " + dateCourteAnnee(auj) + " avec l'app Enso", { taille: 10, couleur: GRIS }); y += 22;
  const semaines = Math.max(1, (ecart(debut, fin) + 1) / 7), nbMuscu = d.salle.length + d.maison.length;
  const tonnage = d.salle.reduce((a, l) => a + volumeSeance(l), 0), mNage = d.nages.reduce((a, l) => a + l.distance, 0), mCardio = d.cardio.reduce((a, s) => a + (s.distance || 0), 0);
  const prog = infoProgramme(programmeEnCours()), jours = Object.keys(prog.days || {}).map(Number).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(j => JOURS[j].toLowerCase());
  const tp = tendancePoids().filter(p => p.dateISO >= debut && p.dateISO <= fin), p0 = tp[0], p1 = tp[tp.length - 1];
  const synthese = [
    ["Séances de musculation", nbMuscu ? nbMuscu + (d.maison.length ? " (" + d.salle.length + " en salle, " + d.maison.length + " à la maison)" : "") + ", soit " + nb(nbMuscu / semaines, 1) + " par semaine" : "aucune"],
    ["Tonnage soulevé (salle)", d.salle.length ? nb(tonnage / 1000, 1) + " t au total, " + nb(tonnage / d.salle.length / 1000, 2) + " t par séance en moyenne" : "—"],
    d.nages.length ? ["Natation", pluriel(d.nages.length, "nage") + ", " + nb(mNage / 1000, 1) + " km au total"] : null,
    d.cardio.length ? ["Cardio (montre)", pluriel(d.cardio.length, "sortie") + ", " + nb(mCardio / 1000, 1) + " km"] : null,
    ["Programme suivi", prog.label + (jours.length ? " (" + jours.join(", ") + ")" : "")],
    p0 && p1 && p0 !== p1 ? ["Poids (tendance)", nb1(p0.t) + " kg -> " + nb1(p1.t) + " kg (" + (p1.t - p0.t > 0 ? "+" : "−") + nb(Math.abs(p1.t - p0.t), 1) + " kg)"] : null,
  ].filter(Boolean);
  synthese.forEach(([k, v]) => { place(16); pdf.texte(M, y + 10, k, { taille: 10, gras: true, couleur: NOIR }); pdf.couper(v, L - 160, 10).forEach((x, i) => { place(14); pdf.texte(M + 160, y + 10, x, { taille: 10, couleur: NOIR }); y += 14; }); y += 2; });

  // 2. Progression par exercice
  const pr = progressionExos(d.salle);
  if (pr.length) {
    titreSection("Progression par exercice");
    const cx = [M, M + 190, M + 240, M + 335, M + 430];
    const entete = () => { place(18); ["Exercice", "Séances", "Première fois", "Dernière fois", "Max estimé*"].forEach((t, i) => pdf.texte(cx[i], y + 9, t, { taille: 8.5, gras: true, couleur: GRIS })); y += 14; };
    entete();
    pr.forEach(x => {
      const noms = pdf.couper(x.nom, 182, 9.5, true), hh = Math.max(noms.length, 2) * 11 + 6;
      if (y + hh > BAS) { page(); entete(); }
      noms.forEach((n, i) => pdf.texte(cx[0], y + 10 + i * 11, n, { taille: 9.5, gras: true, couleur: NOIR }));
      pdf.texte(cx[1], y + 10, String(x.n), { taille: 9.5, couleur: NOIR });
      pdf.texte(cx[2], y + 10, x.s0 ? serieKg(x.s0) : "—", { taille: 9.5, couleur: NOIR }); pdf.texte(cx[2], y + 21, dateMini(x.d0), { taille: 8, couleur: GRIS });
      pdf.texte(cx[3], y + 10, x.s1 ? serieKg(x.s1) : "—", { taille: 9.5, couleur: NOIR }); pdf.texte(cx[3], y + 21, dateMini(x.d1), { taille: 8, couleur: GRIS });
      pdf.texte(cx[4], y + 10, x.m0 ? nb(x.m0) + " -> " + nb(x.m1) + " kg" : "—", { taille: 9.5, couleur: NOIR });
      y += hh; pdf.trait(M, y - 2, M + L, y - 2);
    });
    y += 4;
    ligne("* Charge estimée pour une seule répétition (formule d'Epley), calculée sur la meilleure série de la séance. Les charges des haltères sont par haltère, « pdc » = poids du corps.", { taille: 8, couleur: GRIS });
  }

  // 3. Chaque séance, semaine par semaine
  titreSection("Détail des séances");
  if (!d.tout.length) ligne("Aucune séance sur cette période.", { couleur: GRIS });
  const cx = [M + 6, M + 180, M + L - 48, M + L - 4];
  let semaine = null;
  d.tout.forEach(l => {
    const sem = lundiDe(l.dateISO);
    if (sem !== semaine) { semaine = sem; place(60); y += 6; pdf.texte(M, y + 11, "Semaine du " + dateCourteAnnee(sem), { taille: 11, gras: true, couleur: ACCENT }); y += 18; }
    // En-tête de la séance : bandeau gris, jour et type à gauche, chiffres clés à droite
    let titre, droite, sous = [];
    if (l._t === "s") {
      const s = sortieDeMuscu(l), montre = s && logDeSortie(s)?.log.id === l.id ? s : null, dm = dureeMuscu(l);
      titre = l.seance; droite = [entier(volumeSeance(l)) + " kg", dm ? dm + " min" : null].filter(Boolean).join(" · ");
      if (l.deload) sous.push("semaine légère (charges -40 %)");
      if (montre) sous.push([montre.fcMoy ? "FC moyenne " + montre.fcMoy : null, montre.kcal ? entier(montre.kcal) + " kcal" : null].filter(Boolean).join(", ") + " (montre)");
    } else if (l._t === "m") {
      const m = MAISON.find(x => x.code === l.seance);
      titre = "Maison " + l.seance + (m?.titre ? " · " + m.titre : ""); droite = "circuit";
    } else if (l._t === "n") {
      titre = "Natation" + (l.modele ? " · " + l.modele : ""); droite = entier(l.distance) + " m" + (l.duree ? " · " + dureeS(l.duree) : "");
      const al = allure(l.distance, l.duree);
      sous.push([al ? "allure " + mmss(Math.round(al)) + " aux 100 m" : null, l.nage || null, l.pool ? "bassin " + l.pool + " m" : null, l.kcal ? entier(l.kcal) + " kcal" : null].filter(Boolean).join(" · "));
    } else {
      titre = nomSortie(l); droite = (l.distance > 0 ? kmDe(l.distance) + " km · " : "") + chrono(l.duree);
      sous.push([l.fcMoy ? "FC moyenne " + l.fcMoy : null, l.kcal ? entier(l.kcal) + " kcal" : null].filter(Boolean).join(" · ") + " (montre)");
    }
    sous = sous.filter(Boolean);
    // La séance entière tient sur une page : on mesure d'abord ses lignes
    const lignes = l._t === "s" ? (l.exercices || []).filter(e => seriesDe(e) > 0).map(e => {
      const noms = pdf.couper(e.nom, cx[1] - cx[0] - 8, 9.5), ser = pdf.couper(seriesExo(e).map(serieTexte).join("   "), cx[2] - cx[1] - 50, 9.5);
      return { e, noms, ser, hh: Math.max(noms.length, ser.length) * 12 + 3 };
    }) : [];
    const exosMaison = l._t === "m" ? (l.exercices || []).filter(e => e.tours > 0) : [];
    place(22 + sous.length * 12 + (lignes.length ? 12 + lignes.reduce((a, x) => a + x.hh, 0) : 0) + exosMaison.length * 13);
    pdf.rect(M, y, L, 18, FOND);
    pdf.texte(M + 6, y + 12.5, dateAnnee(l.dateISO) + " · " + titre, { taille: 10, gras: true, couleur: NOIR });
    pdf.texte(M + L - 6, y + 12.5, droite, { taille: 10, gras: true, couleur: NOIR, aDroite: true });
    y += 22;
    sous.forEach(s => { pdf.texte(M + 6, y + 9, s, { taille: 8.5, couleur: GRIS }); y += 12; });
    if (l._t === "s") {
      place(14);
      [["Exercice", 0], ["Séries (kg × répétitions)", 1]].forEach(([t, i]) => pdf.texte(cx[i], y + 8, t, { taille: 8, gras: true, couleur: GRIS }));
      pdf.texte(cx[2], y + 8, "Tonnage", { taille: 8, gras: true, couleur: GRIS, aDroite: true }); pdf.texte(cx[3], y + 8, "Diff.", { taille: 8, gras: true, couleur: GRIS, aDroite: true });
      y += 12;
      lignes.forEach(({ e, noms, ser, hh }) => {
        place(hh);
        noms.forEach((n, i) => pdf.texte(cx[0], y + 10 + i * 12, n, { taille: 9.5, couleur: NOIR }));
        ser.forEach((s, i) => pdf.texte(cx[1], y + 10 + i * 12, s, { taille: 9.5, couleur: NOIR }));
        pdf.texte(cx[2], y + 10, entier(volumeExo(e)) + " kg", { taille: 9.5, couleur: NOIR, aDroite: true });
        if (e.rpe) pdf.texte(cx[3], y + 10, e.rpe + "/10", { taille: 9.5, couleur: NOIR, aDroite: true });
        y += hh; pdf.trait(cx[0], y - 1, M + L - 4, y - 1, { couleur: [228, 228, 228] });
      });
    } else if (l._t === "m") {
      exosMaison.forEach(e => {
        place(13);
        pdf.texte(cx[0], y + 10, e.nom, { taille: 9.5, couleur: NOIR });
        pdf.texte(cx[1], y + 10, pluriel(e.tours, "tour") + (e.reps ? " × " + e.reps + " répétitions" : ""), { taille: 9.5, couleur: NOIR });
        y += 13;
      });
    }
    y += 8;
  });

  // Pied de chaque page
  pdf.chaquePage((i, n) => pdf.texte(pdf.W / 2, pdf.H - 22, "Récapitulatif d'entraînement · page " + (i + 1) + " / " + n, { taille: 8, couleur: GRIS, centre: true }));
  return pdf.octets();
}
