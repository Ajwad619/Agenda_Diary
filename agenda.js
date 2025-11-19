// Attendre que le DOM soit chargé
document.addEventListener("DOMContentLoaded", () => {

  // === VARIABLES GLOBALES ===
  let currentDate = new Date().toISOString().split("T")[0];
  let allData = {};

  // Références boutons navigation
  const btnJourPrecedent = document.getElementById("jourPrecedent");
  const btnJourSuivant = document.getElementById("jourSuivant");
  const btnAujourdhui = document.getElementById("aujourdHui");

  // === FONCTIONS POUR CHAMPS DYNAMIQUES ===
  function ajouterChampRappel() {
    const container = document.getElementById("rappelsContainer");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "rappel-item";
    input.placeholder = `Rappel ${container.children.length + 1}`;
    container.appendChild(input);
    updateDeleteVisibility('rappelsContainer', 'supprimerRappel');
  }

  function ajouterChampPourDemain() {
    const container = document.getElementById("pourDemainContainer");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "pour-demain-item";
    input.placeholder = `Élément ${container.children.length + 1}`;
    container.appendChild(input);
    updateDeleteVisibility('pourDemainContainer', 'supprimerPourDemain');
  }

  function initialiserChampsDynamiques() {
    if (document.getElementById("rappelsContainer").children.length === 0) {
      for (let i = 0; i < 2; i++) ajouterChampRappel();
    }
    if (document.getElementById("pourDemainContainer").children.length === 0) {
      for (let i = 0; i < 2; i++) ajouterChampPourDemain();
    }
  }

  // === UTILITAIRES HEURES ===
  function parseTimeStringToMinutes(str) {
    if (!str) return null;
    const s = String(str).trim().toLowerCase().replace(/\s+/g, "");
    const m = s.match(/^(\d{1,2})(?:h|:)?(\d{0,2})$/);
    if (!m) return null;

    const hh = Number.parseInt(m[1], 10);
    const mm = m[2] === "" ? 0 : Number.parseInt(m[2], 10);

    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;

    return hh * 60 + mm;
  }

  function formatMinutesToLabel(startMin, endMin) {
    const fmt = (m) => {
      const h = Math.floor(m / 60);
      const min = m % 60;
      return min === 0 ? `${h}h` : `${h}h${String(min).padStart(2, "0")}`;
    };
    return `${fmt(startMin)} - ${fmt(endMin)}`;
  }

  // === CRÉER UN CRÉNEAU COMPLET ===
  function creerCreneau(date, startMin, endMin, tache = null) {
    const container = document.getElementById("creneaux");

    const c = document.createElement("div");
    c.className = "creneau";
    c.dataset.start = String(startMin);
    c.dataset.end = String(endMin);

    // --- LABEL ---
    const label = document.createElement("label");
    label.textContent = formatMinutesToLabel(startMin, endMin);
    label.contentEditable = true;
    label.spellcheck = false;
    label.title = "Cliquez pour modifier l'horaire";
    label.addEventListener("blur", () => handleCreneauLabelEdit(c, date));
    label.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); label.blur(); }
    });
    c.appendChild(label);

    // --- INPUT TÂCHE ---
    const input = document.createElement("input");
    input.type = "text";
    input.className = "task-input";
    input.placeholder = "Ajoutez une tâche...";
    if (tache && tache.texte) input.value = tache.texte;
    c.appendChild(input);

    // --- CHECKBOX ---
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.style.display = input.value.trim() ? "inline-block" : "none";

    if (tache && tache.fait) {
      checkbox.checked = true;
      c.classList.add("done");
    }

    checkbox.addEventListener("change", () => {
      c.classList.toggle("done", checkbox.checked);
      saveDataForDate(date);
    });

    input.addEventListener("input", () => {
      checkbox.style.display = input.value.trim() ? "inline-block" : "none";
      saveDataForDate(date);
    });

    c.appendChild(checkbox);

    // --- SUPPRESSION DU CRÉNEAU ---
    const btnSuppr = document.createElement("button");
    btnSuppr.textContent = "–";
    btnSuppr.className = "btn-supprimer-creneau";
    btnSuppr.style.marginLeft = "10px";
    btnSuppr.addEventListener("click", () => {
      if (!confirm("Supprimer ce créneau ?")) return;
      c.remove();
      saveDataForDate(date);
    });
    c.appendChild(btnSuppr);

    // --- INSERTION TRIÉE ---
    const all = Array.from(container.querySelectorAll(".creneau"));
    let inserted = false;

    for (let node of all) {
      if (Number(node.dataset.start) > startMin) {
        container.insertBefore(c, node);
        inserted = true;
        break;
      }
    }

    if (!inserted) container.appendChild(c);
  }

  // === MODIFICATION D’UN CRÉNEAU ===
  function handleCreneauLabelEdit(creneau, date) {
    const label = creneau.querySelector("label");
    const text = label.textContent.trim();

    const m = text.match(/^(.+?)\s*[-–]\s*(.+)$/);
    if (!m) {
      label.textContent = formatMinutesToLabel(
        Number(creneau.dataset.start),
        Number(creneau.dataset.end)
      );
      return;
    }

    const startMin = parseTimeStringToMinutes(m[1]);
    const endMin = parseTimeStringToMinutes(m[2]);

    if (!startMin || !endMin || startMin >= endMin) {
      label.textContent = formatMinutesToLabel(
        Number(creneau.dataset.start),
        Number(creneau.dataset.end)
      );
      return;
    }

    creneau.dataset.start = startMin;
    creneau.dataset.end = endMin;
    label.textContent = formatMinutesToLabel(startMin, endMin);

    // Sauvegarde dans allData
    if (!allData[currentDate]) allData[currentDate] = {};
    if (!allData[currentDate].emploiDuTemps) allData[currentDate].emploiDuTemps = {};

    saveDataForDate(date);
    loadDataForDate(date);  // recharge pour réordonner proprement
  }

    // === GÉNÉRER LA LISTE DES CRÉNEAUX D'UNE DATE ===
  function genererCreneaux(date) {
    const container = document.getElementById("creneaux");
    container.innerHTML = "";

    const data = allData[date] || {};
    const emploi = data.emploiDuTemps || {};

    // Si aucun créneau sauvegardé → on génère 8h → 19h
    if (Object.keys(emploi).length === 0) {
      for (let h = 8; h < 19; h++) {
        const start = h * 60;
        const end = start + 60;
        creerCreneau(date, start, end, { texte: "", fait: false });
      }
      return;
    }

    // Sinon, reconstruire les créneaux existants triés
    Object.keys(emploi)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((startMin) => {
        const tache = emploi[startMin];
        const endMin = startMin + 60;
        creerCreneau(date, startMin, endMin, tache);
      });
  }

  // === VISIBILITÉ DES BOUTONS SUPPRESSION RAPPELS / POUR DEMAIN ===
  function updateDeleteVisibility(containerId, deleteBtnId) {
    const container = document.getElementById(containerId);
    const btn = document.getElementById(deleteBtnId);
    if (!container || !btn) return;

    const hasField = Array.from(container.children).some(el =>
      el.matches && el.matches("input")
    );

    btn.style.display = hasField ? "inline-block" : "none";
  }

  // === SAUVEGARDE SUR LE SERVEUR ===
  function saveDataForDate(date) {
    // Mise à jour du local cache
    allData[date] = {
      humeur: document.getElementById("agendaPage").className.match(/theme-(\w+)/)?.[1] || "",
      nePasOublier: Array.from(document.querySelectorAll("#rappelsContainer .rappel-item")).map(i => i.value),
      pourDemain: Array.from(document.querySelectorAll("#pourDemainContainer .pour-demain-item")).map(i => i.value),
      notes: document.getElementById("notesInput")?.value || "",
      emploiDuTemps: Array.from(document.querySelectorAll(".creneau")).reduce((acc, c) => {
        const startMin = Number(c.dataset.start);
        const input = c.querySelector(".task-input");
        const checkbox = c.querySelector(".task-checkbox");

        if (input && input.value.trim() !== "") {
          acc[startMin] = {
            texte: input.value,
            fait: checkbox ? checkbox.checked : false
          };
        }

        return acc;
      }, {})
    };

    fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [date]: allData[date] })
    })
    .catch(err => console.error("Erreur de sauvegarde :", err));
  }

  let saveTimeout;
  function saveDataForDateDebounced(date) {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => saveDataForDate(date), 500);
  }

  // === CHARGER UNE DATE ===
  function loadDataForDate(date, previousDate = null) {
    const data = allData;

    // Humour + thème
    const page = document.getElementById("agendaPage");
    if (page) {
      page.className = page.className.replace(/\btheme-\w+\b/g, "");
      if (data[date] && data[date].humeur) page.classList.add("theme-" + data[date].humeur);
    }

    // Emoji humeur
    const emoji = document.getElementById("emoji");
    if (emoji) {
      const map = { good:"😊", sad:"😔", angry:"😠", dontknow:"😐" };
      emoji.textContent = data[date]?.humeur ? map[data[date].humeur] : "";
    }

    // Rappels
    const rappels = document.getElementById("rappelsContainer");
    rappels.innerHTML = "";
    if (data[date]?.nePasOublier) {
      data[date].nePasOublier.forEach(v => {
        const i = document.createElement("input");
        i.type = "text";
        i.className = "rappel-item";
        i.value = v;
        rappels.appendChild(i);
      });
    }
    updateDeleteVisibility('rappelsContainer', 'supprimerRappel');

    // Pour demain
    const prd = document.getElementById("pourDemainContainer");
    prd.innerHTML = "";
    if (data[date]?.pourDemain) {
      data[date].pourDemain.forEach(v => {
        const i = document.createElement("input");
        i.type = "text";
        i.className = "pour-demain-item";
        i.value = v;
        prd.appendChild(i);
      });
    }
    updateDeleteVisibility('pourDemainContainer', 'supprimerPourDemain');

    // Notes
    const notes = document.getElementById("notesInput");
    if (notes) notes.value = data[date]?.notes || "";

    // Notes d’hier
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    const ystr = d.toISOString().split("T")[0];
    const notesHier = document.getElementById("notesHierContent");
    if (notesHier) notesHier.textContent = data[ystr]?.notes || "Aucune note pour hier.";

    // Créneaux
    genererCreneaux(date);

    // Affichage de la date
    document.getElementById("date").textContent = new Date(date).toLocaleDateString("fr-FR", {
      weekday:"long", year:"numeric", month:"long", day:"numeric"
    });

    // Bouton humeur
    const btnH = document.getElementById("changerHumeur");
    if (btnH) {
      const today = new Date().toISOString().split("T")[0];
      const future = date > today;
      btnH.disabled = future;
      btnH.style.opacity = future ? "0.5" : "1";
    }

    // Bouton aujourd'hui
    const today = new Date().toISOString().split("T")[0];
    btnAujourdhui.style.display = date === today ? "none" : "block";

    // Maj currentDate (petit délai)
    setTimeout(() => { currentDate = date; }, 100);
  }

  // === NAVIGATION JOURS ===
  btnJourPrecedent.addEventListener("click", () => {
    const prev = currentDate;
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 1);
    loadDataForDate(d.toISOString().split("T")[0], prev);
  });

  btnJourSuivant.addEventListener("click", () => {
    const prev = currentDate;
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 1);
    loadDataForDate(d.toISOString().split("T")[0], prev);
  });

  btnAujourdhui.addEventListener("click", () => {
    const prev = currentDate;
    const today = new Date().toISOString().split("T")[0];
    loadDataForDate(today, prev);
  });

  // Autosave
  document.addEventListener("input", () => saveDataForDateDebounced(currentDate));
  document.addEventListener("change", () => saveDataForDate(currentDate));

  // === CHARGEMENT INITIAL ===
  fetch("/api/data")
    .then(r => r.json())
    .then(json => {
      allData = json;
      loadDataForDate(currentDate);
    });

  // === CHANGER HUMEUR ===
  const btnChangerHumeur = document.getElementById("changerHumeur");
  if (btnChangerHumeur) {
    btnChangerHumeur.addEventListener("click", () => {
      const choice = prompt("1. Good\n2. Sad\n3. Angry\n4. I don't know", "1");
      const map = { "1":"good", "2":"sad", "3":"angry", "4":"dontknow" };
      const humeur = map[choice];
      if (!humeur) return;

      if (!allData[currentDate]) allData[currentDate] = {};
      allData[currentDate].humeur = humeur;

      saveDataForDate(currentDate);
      loadDataForDate(currentDate);
    });
  }

  // === AJOUTER UN RAPPEL ===
  const btnAjouterRappel = document.getElementById("ajouterRappel");
  if (btnAjouterRappel) {
    btnAjouterRappel.addEventListener("click", () => {
      ajouterChampRappel();
      saveDataForDate(currentDate);
    });
  }
  
  // === AJOUTER POUR DEMAIN ===
  const btnAjouterPourDemain = document.getElementById("ajouterPourDemain");
  if (btnAjouterPourDemain) {
    btnAjouterPourDemain.addEventListener("click", () => {
      ajouterChampPourDemain();
      saveDataForDate(currentDate);
    });
  }

  // === SUPPRIMER UN RAPPEL ===
  const btnSupprimerRappel = document.getElementById("supprimerRappel");
  if (btnSupprimerRappel) {
    btnSupprimerRappel.addEventListener("click", () => {
      const container = document.getElementById("rappelsContainer");
      if (container && container.lastChild) {
        container.removeChild(container.lastChild);
        updateDeleteVisibility('rappelsContainer', 'supprimerRappel');
        saveDataForDate(currentDate);
      }
    });
  }
  
  // === SUPPRIMER POUR DEMAIN ===
  const btnSupprimerPourDemain = document.getElementById("supprimerPourDemain");
  if (btnSupprimerPourDemain) {
    btnSupprimerPourDemain.addEventListener("click", () => {
      const container = document.getElementById("pourDemainContainer");
      if (container && container.lastChild) {
        container.removeChild(container.lastChild);
        updateDeleteVisibility('pourDemainContainer', 'supprimerPourDemain');
        saveDataForDate(currentDate);
      }
    });
  }



}); // fin DOMContentLoaded
