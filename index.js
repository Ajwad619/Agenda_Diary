// Attendre que le DOM soit chargé
document.addEventListener("DOMContentLoaded", () => {

  // Sélectionner tous les boutons d’humeur
  const boutonsHumeur = document.querySelectorAll(".humeur-btn");

  // Pour chaque bouton, attacher un événement "click"
  boutonsHumeur.forEach((bouton) => {
    bouton.addEventListener("click", function () {
      const humeur = this.getAttribute("data-humeur");
      console.log("Humeur sélectionnée : " + humeur);
      const today = new Date().toISOString().split("T")[0]; // Obtenir la date d'aujourd'hui au format YYYY-MM-DD

      const data = {
        [today]: {
          humeur: humeur,
        },
      };

      fetch("/api/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })
        .then((response) => response.json())
        .then((result) => {
          console.log(result.message);
          alert("Humeur sauvegardée : " + humeur);
          window.location.href = "/agenda.html";
        })
        .catch((error) => {
          console.error("Erreur:", error);
          alert("Erreur lors de la sauvegarde de l'humeur");
        });
    });
  });

});