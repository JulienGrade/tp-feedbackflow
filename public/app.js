async function checkHealth() {
    const resultEl = document.getElementById("healthResult");
    resultEl.textContent = "Test en cours...";

    try {
        const res = await fetch("/api/health");
        const data = await res.json();

        if (data && data.status === "ok") {
            resultEl.textContent = "Serveur OK";
            return;
        }

        resultEl.textContent = "Réponse inattendue";
    } catch (err) {
        resultEl.textContent = "Erreur de connexion";
    }
}

document.getElementById("btnHealth").addEventListener("click", checkHealth);
