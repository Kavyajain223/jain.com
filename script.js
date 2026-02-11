import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.min.mjs";

const state = {
  text: "",
  profile: {
    name: "Your Name",
    headline: "Your professional headline from LinkedIn will appear here.",
    about:
      "Upload your LinkedIn PDF to auto-generate this summary. Add your own voice to make it stand out.",
    experience: [],
    skills: [],
    education: [],
    meta: ["📍 Global", "💡 Problem Solver", "🤝 Collaboration-driven"]
  },
  images: []
};

const elements = {
  pdfUpload: document.querySelector("#pdf-upload"),
  photoUpload: document.querySelector("#photo-upload"),
  status: document.querySelector("#status"),
  name: document.querySelector("#profile-name"),
  headline: document.querySelector("#profile-headline"),
  about: document.querySelector("#about-text"),
  experience: document.querySelector("#experience-list"),
  skills: document.querySelector("#skills-list"),
  education: document.querySelector("#education-list"),
  quickMeta: document.querySelector("#quick-meta"),
  heroImage: document.querySelector("#hero-image"),
  aboutGallery: document.querySelector("#about-gallery")
};

const sampleData = {
  experience: [
    {
      title: "Product Strategy Consultant",
      org: "Innovation Studio",
      period: "2022 — Present",
      details: "Lead cross-functional initiatives, improve delivery velocity, and shape roadmap decisions."
    },
    {
      title: "Business Analyst",
      org: "Global Services Co.",
      period: "2019 — 2022",
      details: "Translated stakeholder goals into measurable plans and optimized reporting workflows."
    }
  ],
  skills: ["Leadership", "Communication", "Data Analysis", "Project Management", "Stakeholder Management", "SQL"],
  education: [
    {
      degree: "Master of Business Administration",
      school: "Your University",
      year: "2021"
    }
  ]
};

elements.pdfUpload?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    setStatus("Parsing PDF…");
    const text = await extractPdfText(file);
    state.text = text;
    state.profile = parseLinkedInProfile(text);
    renderProfile();
    setStatus("✅ LinkedIn PDF parsed successfully.");
  } catch (error) {
    console.error(error);
    setStatus("❌ Could not parse PDF. Please upload a valid LinkedIn profile PDF.");
  }
});

elements.photoUpload?.addEventListener("change", async (event) => {
  const files = [...(event.target.files || [])].slice(0, 3);
  if (!files.length) return;

  const images = await Promise.all(
    files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        })
    )
  );

  state.images = images;
  renderImages();
  setStatus(`✅ Added ${images.length} personal image${images.length > 1 ? "s" : ""}.`);
});

async function extractPdfText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const chunks = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item) => item.str).join(" ");
    chunks.push(pageText);
  }

  return chunks.join("\n").replace(/\s{2,}/g, " ").trim();
}

function parseLinkedInProfile(text) {
  const normalized = text.replace(/\r/g, "");
  const lines = normalized
    .split(/\n|\s{2,}/)
    .map((line) => line.trim())
    .filter(Boolean);

  const firstLongLine = lines.find((line) => line.length > 18 && line.length < 95) || "Professional Profile";

  const name = lines[0] && lines[0].split(" ").length <= 5 ? lines[0] : "Your Name";
  const headline = lines.find((line, idx) => idx > 0 && line.length > 25 && line.length < 140) || firstLongLine;

  const about = sectionText(normalized, ["About", "Summary"], ["Experience", "Education", "Skills"]) ||
    "Strategic professional with a passion for building meaningful outcomes through collaboration, innovation, and continuous learning.";

  const experienceBlock = sectionText(normalized, ["Experience"], ["Education", "Skills", "Licenses", "Certifications"]);
  const educationBlock = sectionText(normalized, ["Education"], ["Skills", "Licenses", "Certifications", "Projects"]);
  const skillsBlock = sectionText(normalized, ["Skills"], ["Education", "Experience", "Languages", "Projects"]);

  const experience = splitEntries(experienceBlock)
    .slice(0, 6)
    .map((entry) => {
      const parts = entry.split(" • ").map((part) => part.trim()).filter(Boolean);
      const title = parts[0] || entry.slice(0, 65);
      return {
        title,
        org: parts[1] || "Organization",
        period: findDateSpan(entry) || "Dates unavailable",
        details: entry.slice(0, 220)
      };
    });

  const education = splitEntries(educationBlock)
    .slice(0, 4)
    .map((entry) => {
      const parts = entry.split(" • ").map((part) => part.trim()).filter(Boolean);
      return {
        degree: parts[0] || entry.slice(0, 70),
        school: parts[1] || "Institution",
        year: entry.match(/(19|20)\d{2}/)?.[0] || ""
      };
    });

  const skills = extractSkills(skillsBlock, normalized);

  return {
    name,
    headline,
    about,
    experience: experience.length ? experience : sampleData.experience,
    skills: skills.length ? skills : sampleData.skills,
    education: education.length ? education : sampleData.education,
    meta: [
      `✨ ${countWords(about)} word profile`,
      `📚 ${education.length || sampleData.education.length} education highlight${(education.length || sampleData.education.length) > 1 ? "s" : ""}`,
      `🏆 ${skills.length || sampleData.skills.length} key skills`
    ]
  };
}

function sectionText(fullText, starts, stops) {
  const lower = fullText.toLowerCase();
  let startIndex = -1;

  for (const heading of starts) {
    const idx = lower.indexOf(heading.toLowerCase());
    if (idx >= 0 && (startIndex < 0 || idx < startIndex)) {
      startIndex = idx + heading.length;
    }
  }

  if (startIndex < 0) return "";

  let endIndex = fullText.length;
  for (const stop of stops) {
    const idx = lower.indexOf(stop.toLowerCase(), startIndex);
    if (idx >= 0 && idx < endIndex) {
      endIndex = idx;
    }
  }

  return fullText.slice(startIndex, endIndex).replace(/\s+/g, " ").trim();
}

function splitEntries(block = "") {
  return block
    .split(/(?=\b[A-Z][a-z]+(?:\s[A-Z][a-z]+){0,5}\s(?:at|\|)|\b(19|20)\d{2}\b)/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 24);
}

function findDateSpan(text) {
  const match = text.match(/((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4}\s[-–]\s(?:Present|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{4}|\d{4}))/i);
  return match?.[0] || "";
}

function extractSkills(skillsBlock, fullText) {
  const source = skillsBlock.length > 20 ? skillsBlock : sectionText(fullText, ["Top Skills", "Skills"], ["Languages", "Education", "Experience"]);

  return [...new Set(source
    .split(/[,•|]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 1 && item.length < 36)
    .slice(0, 18))];
}

function renderProfile() {
  const { profile } = state;
  elements.name.textContent = profile.name;
  elements.headline.textContent = profile.headline;
  elements.about.textContent = profile.about;

  elements.quickMeta.innerHTML = profile.meta.map((item) => `<li>${item}</li>`).join("");

  elements.experience.innerHTML = profile.experience
    .map(
      (job) => `
      <article class="timeline-item">
        <div class="item-title">${escapeHtml(job.title)}</div>
        <div class="item-meta">${escapeHtml(job.org)} • ${escapeHtml(job.period)}</div>
        <p>${escapeHtml(job.details)}</p>
      </article>
    `
    )
    .join("");

  elements.skills.innerHTML = profile.skills
    .map((skill) => `<div class="skill-tag">${escapeHtml(skill)}</div>`)
    .join("");

  elements.education.innerHTML = profile.education
    .map(
      (item) => `
      <article class="card">
        <div class="item-title">${escapeHtml(item.degree)}</div>
        <div class="item-meta">${escapeHtml(item.school)}</div>
        <p>${escapeHtml(item.year)}</p>
      </article>
    `
    )
    .join("");
}

function renderImages() {
  if (!state.images.length) return;

  elements.heroImage.src = state.images[0];
  elements.aboutGallery.innerHTML = state.images
    .map((src, idx) => `<img src="${src}" alt="Personal upload ${idx + 1}" loading="lazy" />`)
    .join("");
}

function setStatus(message) {
  elements.status.textContent = message;
}

function escapeHtml(value = "") {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function countWords(value = "") {
  return value.split(/\s+/).filter(Boolean).length;
}

function initReveals() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("active");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
}

function initParallax() {
  const heroImage = elements.heroImage;

  window.addEventListener("scroll", () => {
    const shift = window.scrollY * 0.035;
    heroImage.style.transform = `translateY(${Math.min(shift, 24)}px)`;
  });
}

function initParticles() {
  const canvas = document.querySelector("#particle-canvas");
  const ctx = canvas.getContext("2d");
  const particles = [];
  const particleCount = 44;

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };

  class Particle {
    constructor() {
      this.reset();
      this.y = Math.random() * canvas.height;
    }

    reset() {
      this.x = Math.random() * canvas.width;
      this.y = canvas.height + Math.random() * 120;
      this.size = Math.random() * 2 + 0.4;
      this.speed = Math.random() * 0.5 + 0.15;
      this.alpha = Math.random() * 0.6 + 0.15;
    }

    update() {
      this.y -= this.speed;
      this.x += Math.sin(this.y * 0.004) * 0.25;
      if (this.y < -12) {
        this.reset();
      }
    }

    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(124, 77, 255, ${this.alpha})`;
      ctx.fill();
    }
  }

  for (let i = 0; i < particleCount; i += 1) {
    particles.push(new Particle());
  }

  const animate = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((particle) => {
      particle.update();
      particle.draw();
    });
    requestAnimationFrame(animate);
  };

  resize();
  animate();
  window.addEventListener("resize", resize);
}

renderProfile();
initReveals();
initParallax();
initParticles();
