document.addEventListener("DOMContentLoaded", () => {
  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");

  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navLinks.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        navLinks.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Mark the current page in the shared navigation.
  const page = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-link").forEach((link) => {
    if (link.getAttribute("href") === page) link.classList.add("active");
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.querySelector(link.getAttribute("href"));
      if (target) {
        event.preventDefault();
        target.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  const revealObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 })
    : null;

  document.querySelectorAll(".reveal").forEach((element) => {
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add("visible");
  });

  setupDestinationFilters();
  setupActivityFilters();
  setupDestinationFavorites();
  setupBackToTop();
  setupTeamPopup();
  setupTripPlanner();
});

function setupTripPlanner() {
  const form = document.querySelector("#trip-planner-form");
  if (!form) return;

  const summary = document.querySelector("#trip-summary");
  const itinerary = document.querySelector("#itinerary-list");
  const empty = document.querySelector("#itinerary-empty");
  const stopCount = document.querySelector("#stop-count");
  const tripDays = document.querySelector("#trip-days");
  const estimatedCost = document.querySelector("#estimated-cost");
  const travelersCount = document.querySelector("#travelers-count");
  const budgetFill = document.querySelector("#budget-bar-fill");
  const budgetMessage = document.querySelector("#budget-message");
  const budgetPercentage = document.querySelector("#budget-percentage");
  const costPerTraveler = document.querySelector("#cost-per-traveler");
  const itineraryCount = document.querySelector("#itinerary-count");
  let stops = [];

  try {
    const savedStops = JSON.parse(localStorage.getItem("explore-salone-itinerary") || "[]");
    if (Array.isArray(savedStops)) {
      stops = savedStops.filter((stop) =>
        stop &&
        typeof stop.destination === "string" &&
        typeof stop.activity === "string" &&
        Number.isFinite(Number(stop.day))
      ).map((stop) => ({ ...stop, day: Number(stop.day) }));
    }
  } catch (_) {
    stops = [];
  }

  function formatLeones(amount) {
    return `Le ${amount.toLocaleString("en-SL")}`;
  }

  function render() {
    itinerary.innerHTML = "";
    stops.forEach((stop, index) => {
      const item = document.createElement("li");
      item.className = "itinerary-item reveal visible";

      const day = document.createElement("div");
      day.className = "itinerary-day";
      day.innerHTML = `<strong>${stop.day}</strong><span>Day</span>`;

      const details = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = stop.destination;
      const activity = document.createElement("span");
      activity.textContent = stop.activity;
      details.append(title, activity);

      const remove = document.createElement("button");
      remove.className = "remove-stop";
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${stop.destination}`);
      remove.dataset.index = String(index);
      remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';

      item.append(day, details, remove);
      itinerary.appendChild(item);
    });

    empty.classList.toggle("hidden", stops.length !== 0);
    stopCount.textContent = String(stops.length);
    itineraryCount.textContent = `${stops.length} ${stops.length === 1 ? "stop" : "stops"}`;

    const duration = Number(form.elements.duration.value) || 1;
    const travelers = Number(form.elements.travelers.value) || 1;
    const budget = Number(form.elements.budget.value) || 0;
    const estimated = travelers * duration * 850000;
    tripDays.textContent = String(duration);
    travelersCount.textContent = String(travelers);
    estimatedCost.textContent = formatLeones(estimated);
    costPerTraveler.textContent = formatLeones(travelers > 0 ? estimated / travelers : 0);

    const percentage = budget > 0 ? (estimated / budget) * 100 : 0;
    const displayPercentage = `${Math.round(percentage)}%`;
    budgetFill.style.width = `${Math.min(percentage, 100)}%`;
    budgetFill.parentElement.setAttribute("aria-valuenow", String(Math.min(Math.round(percentage), 100)));
    budgetPercentage.textContent = displayPercentage;
    budgetFill.style.background = budget > 0 && estimated > budget ? "#b42318" : "var(--green)";
    budgetMessage.textContent = budget > 0
      ? (estimated > budget ? "Estimated cost exceeds the selected budget." : "Estimated cost is within the selected budget.")
      : "Enter a budget to check trip affordability.";
    budgetMessage.classList.toggle("warning", budget > 0 && estimated > budget);

    localStorage.setItem("explore-salone-itinerary", JSON.stringify(stops));
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const plannedDay = Number(data.get("day"));
    const duration = Number(form.elements.duration.value);
    if (plannedDay > duration) {
      form.elements.day.setCustomValidity(`Choose a day from 1 to ${duration}.`);
      form.elements.day.reportValidity();
      form.elements.day.setCustomValidity("");
      return;
    }
    stops.push({
      destination: data.get("destination"),
      activity: data.get("activity"),
      day: plannedDay
    });
    stops.sort((a, b) => a.day - b.day);
    form.elements.destination.value = "";
    form.elements.activity.value = "";
    render();
  });

  itinerary.addEventListener("click", (event) => {
    const button = event.target.closest(".remove-stop");
    if (!button) return;
    stops.splice(Number(button.dataset.index), 1);
    render();
  });

  form.querySelectorAll("input, select").forEach((field) => {
    field.addEventListener("change", render);
  });

  form.elements.duration.addEventListener("change", () => {
    const duration = Number(form.elements.duration.value) || 1;
    form.elements.day.max = String(duration);
    if (Number(form.elements.day.value) > duration) form.elements.day.value = String(duration);
  });

  const clearButton = document.querySelector("#clear-itinerary");
  if (clearButton) {
    clearButton.addEventListener("click", () => {
      stops = [];
      render();
    });
  }

  if (summary) summary.setAttribute("aria-live", "polite");
  render();
}

function setupActivityFilters() {
  const cards = Array.from(document.querySelectorAll(".activity-card"));
  const searchInput = document.querySelector("#activity-search");
  const searchForm = document.querySelector("#activity-search-form");
  const filterButtons = document.querySelectorAll(".activity-filter");
  const count = document.querySelector("#activity-results-count");
  const emptyState = document.querySelector("#activity-empty-state");
  if (!cards.length || !searchInput || !searchForm) return;

  let selectedCategory = "all";

  function applyFilters() {
    const term = searchInput.value.toLowerCase().trim();
    let visibleCount = 0;

    cards.forEach((card) => {
      const searchableText = `${card.dataset.name || ""} ${card.textContent || ""}`.toLowerCase();
      const categories = card.dataset.category || "";
      const matchesSearch = !term || searchableText.includes(term);
      const matchesCategory = selectedCategory === "all" || categories.includes(selectedCategory);
      const visible = matchesSearch && matchesCategory;
      card.classList.toggle("hidden", !visible);
      if (visible) visibleCount += 1;
    });

    if (count) count.textContent = `${visibleCount} ${visibleCount === 1 ? "activity" : "activities"}`;
    if (emptyState) emptyState.classList.toggle("hidden", visibleCount !== 0);
  }

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applyFilters();
  });
  searchInput.addEventListener("input", applyFilters);

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      selectedCategory = button.dataset.category || "all";
      filterButtons.forEach((item) => item.classList.toggle("active", item === button));
      applyFilters();
    });
  });
}

function setupDestinationFavorites() {
  const cards = document.querySelectorAll(".destination-card");
  if (!cards.length) return;

  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem("explore-salone-favourites") || "[]");
  } catch (_) {
    saved = [];
  }

  cards.forEach((card) => {
    const title = card.querySelector("h3")?.textContent.trim();
    if (!title) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "favourite-button";
    button.setAttribute("aria-pressed", String(saved.includes(title)));
    button.innerHTML = `<i class="fa-${saved.includes(title) ? "solid" : "regular"} fa-heart"></i>
      <span>${saved.includes(title) ? "Saved" : "Save"}</span>`;

    button.addEventListener("click", () => {
      saved = JSON.parse(localStorage.getItem("explore-salone-favourites") || "[]");
      const isSaved = saved.includes(title);
      saved = isSaved ? saved.filter((item) => item !== title) : [...saved, title];
      localStorage.setItem("explore-salone-favourites", JSON.stringify(saved));
      button.setAttribute("aria-pressed", String(!isSaved));
      button.classList.toggle("saved", !isSaved);
      button.innerHTML = `<i class="fa-${isSaved ? "regular" : "solid"} fa-heart"></i>
        <span>${isSaved ? "Save" : "Saved"}</span>`;
    });

    card.querySelector(".card-body")?.appendChild(button);
  });
}

function setupTeamPopup() {
  const buttons = document.querySelectorAll(".team-popup-button");
  if (!buttons.length) return;

  const dialog = document.createElement("dialog");
  dialog.className = "team-popup-dialog";
  dialog.setAttribute("aria-labelledby", "team-popup-heading");
  dialog.innerHTML = `
    <div class="team-popup-header">
      <h2 id="team-popup-heading">Meet Our Team</h2>
      <button class="team-popup-close" type="button" aria-label="Close team popup">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <div class="team-popup-grid">
      <a class="team-popup-link" href="https://github.com/jamesbanya72-tech" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i><span>jamesbanya72-tech</span></a>
      <a class="team-popup-link" href="https://github.com/davy-cpu" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i><span>davy-cpu</span></a>
      <a class="team-popup-link" href="https://github.com/aminatamansaray091-makerd" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i><span>aminatamansaray091-makerd</span></a>
      <a class="team-popup-link" href="https://github.com/lawsonjuel-create" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i><span>lawsonjuel-create</span></a>
      <a class="team-popup-link" href="https://github.com/henryindolo-gif" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i><span>henryindolo-gif</span></a>
    </div>`;
  document.body.appendChild(dialog);

  const closeButton = dialog.querySelector(".team-popup-close");
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    });
  });

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function setupBackToTop() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "back-to-top";
  button.setAttribute("aria-label", "Back to top");
  button.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
  document.body.appendChild(button);

  button.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", () => {
    button.classList.toggle("visible", window.scrollY > 500);
  }, { passive: true });
}

function setupDestinationFilters() {
  const cards = Array.from(document.querySelectorAll(".destination-card[data-category]"));
  const searchInput = document.querySelector("#destination-search");
  const categorySelect = document.querySelector("#category-select");
  const searchForm = document.querySelector("#destination-search-form");
  const sidebarFilters = document.querySelectorAll(".category-filter");
  const results = document.querySelector("#destination-results");
  const emptyState = document.querySelector("#empty-state");
  if (!cards.length || !searchInput || !categorySelect || !searchForm) return;

  function normalize(value) {
    return value.toLowerCase().trim();
  }

  function applyFilters() {
    const term = normalize(searchInput.value);
    const selectedCategory = normalize(categorySelect.value);
    let visibleCount = 0;

    cards.forEach((card) => {
      const name = normalize(card.dataset.name || card.querySelector("h3")?.textContent || "");
      const location = normalize(card.dataset.location || "");
      const categories = normalize(card.dataset.category || "");
      const matchesSearch = !term || `${name} ${location} `.includes(term);
      const matchesCategory = !selectedCategory || selectedCategory === "all" ||
        categories.includes(selectedCategory === "beaches" ? "beach" : selectedCategory);
      const visible = matchesSearch && matchesCategory;
      card.classList.toggle("hidden", !visible);
      if (visible) visibleCount += 1;
    });

    sidebarFilters.forEach((button) => {
      button.classList.toggle("active", normalize(button.dataset.category) === selectedCategory);
    });
    if (emptyState) emptyState.classList.toggle("hidden", visibleCount !== 0);
    if (results) results.setAttribute("aria-live", "polite");
  }

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applyFilters();
  });

  searchInput.addEventListener("input", applyFilters);
  categorySelect.addEventListener("change", () => {
    applyFilters();
  });

  sidebarFilters.forEach((button) => {
    button.addEventListener("click", () => {
      categorySelect.value = button.dataset.category;
      applyFilters();
    });
  });

  applyFilters();
}

// Native validation is handled by the browser. This function is attached below
// so validation remains clear when JavaScript is enabled.
document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("#contact-form");
  const success = document.querySelector("#form-success");
  const travelDate = document.querySelector("#travel-date");
  if (travelDate) {
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
      .toISOString().split("T")[0];
    travelDate.min = localDate;
  }
  if (!form || !success) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    form.querySelectorAll(".invalid").forEach((field) => field.classList.remove("invalid"));
    form.querySelectorAll(".form-error").forEach((error) => { error.textContent = ""; });

    if (!form.checkValidity()) {
      form.querySelectorAll("input, select, textarea").forEach((field) => {
        if (!field.validity.valid && field.name) {
          field.classList.add("invalid");
          const error = document.querySelector(`#${field.id}-error`);
          if (error) error.textContent = getFieldError(field);
        }
      });
      form.querySelector(":invalid")?.focus();
      success.style.display = "none";
      return;
    }

    const email = form.elements.email;
    if (!email.validity.valid) {
      email.classList.add("invalid");
      document.querySelector("#email-error").textContent = "Please enter a valid email address.";
      email.focus();
      return;
    }

    email.setCustomValidity("");
    success.style.display = "block";
    success.textContent = "Thank you for contacting Explore Salone! Your message has been received.";
    // This website has no backend or form-processing service, so no message
    // is emailed, transmitted, or saved by this client-side confirmation.
    form.reset();
  });

  form.querySelectorAll("input, textarea").forEach((field) => {
    field.addEventListener("input", () => {
      if (field.type === "email") field.setCustomValidity("");
      field.classList.remove("invalid");
      const error = document.querySelector(`#${field.id}-error`);
      if (error) error.textContent = "";
    });
  });

  form.querySelectorAll("select").forEach((field) => {
    field.addEventListener("change", () => {
      field.classList.remove("invalid");
      const error = document.querySelector(`#${field.id}-error`);
      if (error) error.textContent = "";
    });
  });
});

function getFieldError(field) {
  if (field.validity.valueMissing) return "This field is required.";
  if (field.validity.typeMismatch) return "Please enter a valid value.";
  if (field.validity.tooShort) return `Please use at least ${field.minLength} characters.`;
  if (field.validity.tooLong) return `Please use no more than ${field.maxLength} characters.`;
  return "Please check this field.";
}
