// js-public/main.js

document.addEventListener("DOMContentLoaded", () => {
    const year = document.getElementById("tahun-sekarang");
    if (year) year.textContent = new Date().getFullYear();

    const navbar = document.querySelector(".navbar");
    const navLinks = document.querySelector(".nav-links");
    if (navbar && navLinks) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "nav-toggle";
        toggle.setAttribute("aria-label", "Buka navigasi");
        toggle.setAttribute("aria-expanded", "false");
        toggle.innerHTML = '<i class="fas fa-bars" aria-hidden="true"></i>';
        navbar.querySelector(".container").appendChild(toggle);
        toggle.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("is-open");
            toggle.setAttribute("aria-expanded", String(isOpen));
            toggle.setAttribute("aria-label", isOpen ? "Tutup navigasi" : "Buka navigasi");
            toggle.innerHTML = `<i class="fas fa-${isOpen ? "xmark" : "bars"}" aria-hidden="true"></i>`;
        });
        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("is-open");
                toggle.setAttribute("aria-expanded", "false");
                toggle.setAttribute("aria-label", "Buka navigasi");
                toggle.innerHTML = '<i class="fas fa-bars" aria-hidden="true"></i>';
            });
        });
    }
    
    if (navbar) {
        window.addEventListener("scroll", () => {
            if (window.scrollY > 20) {
                navbar.style.boxShadow = "0 4px 15px rgba(0,0,0,0.1)";
            } else {
                navbar.style.boxShadow = "0 2px 10px rgba(0,0,0,0.05)";
            }
        });
    }

});