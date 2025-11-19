const express = require("express");
const fs = require("fs").promises;
const path = require("path");

const app = express();
const PORT = 3000;

// Middleware pour parser le JSON
app.use(express.json());

// Middleware pour servir les fichiers statiques
app.use(express.static(path.join(__dirname, ".")));

// Route GET /api/data → retourne toutes les données
app.get("/api/data", async (req, res) => {
  try {
    const data = await fs.readFile("data.json", "utf8");
    res.json(JSON.parse(data));
  } catch (err) {
    console.error("Erreur lors de la lecture de data.json:", err);
    res.status(500).json({ error: "Impossible de charger les données." });
  }
});

// Route POST /api/save → sauvegarde les données
app.post("/api/save", async (req, res) => {
  try {
    const newData = req.body; // { [date]: { humeur: ..., nePasOublier: ..., ... } }

    // Charger les données existantes
    let existingData = {};
    try {
      const data = await fs.readFile("data.json", "utf8");
      existingData = JSON.parse(data);
    } catch (err) {
      console.log("Aucun fichier data.json trouvé — création d'un nouveau.");
    }

    // Fusionner les nouvelles données avec les existantes
    const mergedData = { ...existingData, ...newData };

    // Sauvegarder
    await fs.writeFile("data.json", JSON.stringify(mergedData, null, 2), "utf8");

    res.json({ message: "Données sauvegardées avec succès." });
  } catch (err) {
    console.error("Erreur lors de la sauvegarde des données:", err);
    res.status(500).json({ error: "Erreur interne du serveur." });
  }
});

// Route racine → redirige vers index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});