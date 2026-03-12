document.addEventListener('DOMContentLoaded', () => {

  // --- 1. Real-time Clock ---
  const clockEl = document.getElementById('clock-text');
  const updateClock = () => {
    const now = new Date();
    const options = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' };
    if (clockEl) clockEl.textContent = now.toLocaleDateString('bg-BG', options) + ' EET';
  };
  setInterval(updateClock, 1000);
  updateClock();

  // --- 2. Toast Notifications ---
  const createToast = (message) => {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    // Trigger reflow & show
    setTimeout(() => toast.classList.add('show'), 10);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  };

  // SPA Interactions
  document.querySelectorAll('[data-target]').forEach(item => {
    item.addEventListener('click', (e) => {
      // Only prevent default if it's a link to stop hash jumping
      if (item.tagName === 'A') e.preventDefault();

      // Skip if it doesn't have a target
      const targetId = item.getAttribute('data-target');
      if (!targetId) return;

      // Update active nav styling (only if it's a sidebar nav item)
      if (item.classList.contains('nav-item')) {
        const currentActiveNav = document.querySelector('.nav-item.active');
        if (currentActiveNav) currentActiveNav.classList.remove('active');
        item.classList.add('active');
      } else {
        // If clicked from outside sidebar (like header profile), remove sidebar active states
        const currentActiveNav = document.querySelector('.nav-item.active');
        if (currentActiveNav) currentActiveNav.classList.remove('active');
      }

      // Hide all views, show targeted view
      document.querySelectorAll('.view-section').forEach(view => {
        view.classList.remove('active');
      });
      const targetView = document.getElementById(targetId);
      if (targetView) {
        targetView.classList.add('active');

        // If map view is opened, trigger resize to prevent rendering bugs
        if (targetId === 'view-overview') {
          setTimeout(() => map.invalidateSize(), 150);
        }
      }
    });
  });

  // --- 3. Data Mock ---
  const vehiclesData = [
    { id: 'DK7283', driver: 'M. Dubois', location: 'Paris, FR', coords: [48.8566, 2.3522], status: 'На смяна-Редовен', statusClass: 'color-green', pin: 'green-pin', viol: 'Няма' },
    { id: 'PL0112', driver: 'J. Kowalski', location: 'Warsaw, PL', coords: [52.2297, 21.0122], status: 'Почивка-Редовен', statusClass: 'color-green', pin: 'green-pin', viol: 'Няма' },
    { id: 'DE4410', driver: 'H. Müller', location: 'Berlin, DE', coords: [52.5200, 13.4050], status: 'Шофира-Наближава лимит', statusClass: 'color-gold', pin: 'gold-pin', viol: 'Няма' },
    { id: 'ES1982', driver: 'C. Garcia', location: 'Madrid, ES', coords: [40.4168, -3.7038], status: 'Активно нарушение', statusClass: 'color-red', pin: 'red-pin', viol: 'Просрочено време шофиране' },
    { id: 'RO5055', driver: 'A. Popescu', location: 'Bucureşti, RO', coords: [44.4268, 26.1025], status: 'Активно нарушение', statusClass: 'color-red', pin: 'red-pin', viol: 'Почивка -15мин' },
    { id: 'CZ3321', driver: 'P. Novak', location: 'Prague, CZ', coords: [50.0755, 14.4378], status: 'Шофира-Редовен', statusClass: 'color-green', pin: 'green-pin', viol: 'Няма' },
    { id: 'HU9901', driver: 'L. Farkas', location: 'Budapest, HU', coords: [47.4979, 19.0402], status: 'Почивка-Редовен', statusClass: 'color-green', pin: 'green-pin', viol: 'Няма' }
  ];

  // --- 4. Initialize Leaflet Map ---
  const mapLayers = {
    dark: L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '© Stadia Maps',
      subdomains: 'abcd',
      maxBoundsViscosity: 1.0
    }),
    light: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '© CartoDB',
      subdomains: 'abcd',
      maxBoundsViscosity: 1.0
    }),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '© Esri',
      subdomains: 'abcd',
      maxBoundsViscosity: 1.0
    })
  };

  const map = L.map('eu-map', {
    zoomControl: true,
    attributionControl: false,
    layers: [mapLayers.dark],
    worldCopyJump: true // This makes markers repeat across the world
  }).setView([50.1657, 12.4515], 4.2);

  // Map Style Switcher
  const styleSelect = document.getElementById('map-style-select');
  let currentLayer = mapLayers.dark;

  if (styleSelect) {
    styleSelect.addEventListener('change', (e) => {
      // Save current zoom and center
      const zoom = map.getZoom();
      const center = map.getCenter();

      // Remove current layer
      map.removeLayer(currentLayer);

      // Add new layer
      currentLayer = mapLayers[e.target.value];
      currentLayer.addTo(map);

      // Restore zoom and center
      map.setView(center, zoom);
    });
  }

  const createPin = (colorClass) => {
    return L.divIcon({
      className: `custom-pin ${colorClass}`,
      html: '<div class="pulse-ring"></div><div class="core"></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  };

  // Dictionary to hold marker references
  const mapMarkers = {};

  vehiclesData.forEach(v => {
    const marker = L.marker(v.coords, { icon: createPin(v.pin) })
      .bindPopup(`
                <div class="popup-title">${v.id} - ${v.driver}</div>
                <div class="popup-subtitle">${v.location}</div>
                <div>Статус: <span class="${v.statusClass}">${v.status}</span></div>
                <div>Нарушения: <span class="${v.viol !== 'Няма' ? 'color-red' : ''}">${v.viol}</span></div>
            `)
      .addTo(map);

    mapMarkers[v.id] = marker;
  });


  // --- 5. Render Table ---
  const tbody = document.getElementById('vehicles-table-body');
  const filterSelect = document.getElementById('table-filter-select');

  const renderTable = (filter = 'all') => {
    if (!tbody) return;
    tbody.innerHTML = '';

    let filtered = vehiclesData;
    if (filter === 'violations') filtered = vehiclesData.filter(v => v.pin === 'red-pin');
    if (filter === 'compliant') filtered = vehiclesData.filter(v => v.pin === 'green-pin');

    filtered.forEach(v => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
                <td>${v.id}</td>
                <td>${v.driver}</td>
                <td>${v.location}</td>
                <td class="${v.statusClass}">${v.status}</td>
                <td class="${v.viol !== 'Няма' ? 'color-red' : ''}">${v.viol}</td>
            `;

      // Hover Interactions: Link table row to map marker
      tr.addEventListener('mouseenter', () => {
        if (mapMarkers[v.id]) {
          mapMarkers[v.id].openPopup();
          tr.classList.add('highlighted');
        }
      });
      tr.addEventListener('mouseleave', () => {
        if (mapMarkers[v.id]) {
          mapMarkers[v.id].closePopup();
          tr.classList.remove('highlighted');
        }
      });

      // Click to fly to
      tr.addEventListener('click', () => {
        map.flyTo(v.coords, 8, { duration: 1.5 });
        setTimeout(() => mapMarkers[v.id].openPopup(), 1500);
      });

      tbody.appendChild(tr);
    });
  };

  renderTable(); // Initial render

  if (filterSelect) {
    filterSelect.addEventListener('change', (e) => {
      renderTable(e.target.value);
      createToast('Филтърът е приложен.');
    });
  }

  // Simulate real-time updates (Randomly increase active violations occasionally)
  setInterval(() => {
    if (Math.random() > 0.8) {
      const activeVEl = document.getElementById('active-violations-count');
      if (activeVEl) {
        let count = parseInt(activeVEl.textContent.replace('+', ''));
        activeVEl.textContent = `+${count + 1}`;
        createToast('⚠️ Отчетено е ново нарушение в реално време!');
      }
    }
  }, 15000);


  // --- 6. Chart.js Configurations ---
  Chart.defaults.color = '#9CA3AF';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.plugins.tooltip.backgroundColor = '#181C26';
  Chart.defaults.plugins.tooltip.borderColor = 'rgba(255,255,255,0.06)';
  Chart.defaults.plugins.tooltip.borderWidth = 1;

  const ctxDonut = document.getElementById('violationsChart')?.getContext('2d');
  if (ctxDonut) {
    new Chart(ctxDonut, {
      type: 'doughnut',
      data: {
        labels: ['Време за шофиране', 'Време за почивка', 'Други'],
        datasets: [{
          data: [18, 6, 4],
          backgroundColor: ['#EAB308', '#EF4444', '#F3F4F6'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '76%', plugins: { legend: { display: false } } }
    });
  }

  const ctxLine = document.getElementById('trendChart')?.getContext('2d');
  if (ctxLine) {
    let gradient = ctxLine.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, 'rgba(234, 179, 8, 0.25)');
    gradient.addColorStop(1, 'rgba(234, 179, 8, 0.0)');

    new Chart(ctxLine, {
      type: 'line',
      data: {
        labels: ['4 Окт', '6 Окт', '8 Окт', '10 Окт', '12 Окт', '14 Окт'],
        datasets: [{
          label: 'Съответствие %',
          data: [93, 94.5, 93.8, 95.2, 96.0, 96.4],
          borderColor: '#EAB308',
          backgroundColor: gradient,
          borderWidth: 2,
          pointBackgroundColor: '#181C26',
          pointBorderColor: '#EAB308',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false, drawBorder: false }, ticks: { font: { size: 11 } } },
          y: { min: 90, max: 100, grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, ticks: { stepSize: 2, font: { size: 11 }, callback: function (value) { return value + '%'; } } }
        }
      }
    });
  }


  // --- 7. Full Drivers View Logic with Pagination ---

  // Configuration
  const ITEMS_PER_PAGE = 7;
  let currentPage = 1;
  let filteredDrivers = [];

  // Generate realistic driver data (512 drivers)
  const firstNames = ['Mikhail', 'Jean', 'Hans', 'Carlos', 'Andrei', 'Pavel', 'Laszlo', 'Marco', 'Francesco', 'Wojciech', 'Krzysztof', 'Stefan', 'Dimitri', 'Nikola', 'Petar', 'Ivan', 'Georgi', 'Tomas', 'Erik', 'Lars'];
  const lastNames = ['Dubois', 'Müller', 'Garcia', 'Popescu', 'Novak', 'Farkas', 'Rossi', 'Bianchi', 'Lewandowski', 'Nowak', 'Weber', 'Jensen', 'Andersen', 'Pedersen', 'Nielsen', 'Georgiev', 'Ivanov', 'Johansson', 'Bergman', 'Klein'];
  const fleets = ['BG Fleet Hub', 'RO East Division', 'EU West Ops'];
  const countries = ['BG', 'RO', 'DE', 'PL', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'CZ', 'HU', 'DK', 'SE'];
  const cities = {
    'BG': ['Sofia', 'Plovdiv', 'Varna', 'Burgas'],
    'RO': ['București', 'Cluj-Napoca', 'Timișoara', 'Iași'],
    'DE': ['Berlin', 'München', 'Hamburg', 'Frankfurt'],
    'PL': ['Warsaw', 'Kraków', 'Gdańsk', 'Wrocław'],
    'FR': ['Paris', 'Lyon', 'Marseille', 'Toulouse'],
    'ES': ['Madrid', 'Barcelona', 'Valencia', 'Sevilla'],
    'IT': ['Roma', 'Milano', 'Napoli', 'Torino'],
    'NL': ['Amsterdam', 'Rotterdam', 'Den Haag'],
    'BE': ['Brussels', 'Antwerp', 'Ghent'],
    'AT': ['Vienna', 'Salzburg', 'Innsbruck'],
    'CZ': ['Prague', 'Brno', 'Ostrava'],
    'HU': ['Budapest', 'Debrecen', 'Szeged'],
    'DK': ['Copenhagen', 'Aarhus', 'Odense'],
    'SE': ['Stockholm', 'Gothenburg', 'Malmö']
  };
  const violationTypes = ['Време за шофиране', 'Време за почивка', 'Дневна почивка', 'Седмична почивка', null];
  const statuses = ['active', 'resting', 'near_limit', 'violation'];
  const riskLevels = ['low', 'medium', 'high'];

  function generateDrivers(count) {
    const drivers = [];
    for (let i = 1; i <= count; i++) {
      const country = countries[Math.floor(Math.random() * countries.length)];
      const cityList = cities[country];
      const city = cityList[Math.floor(Math.random() * cityList.length)];
      const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
      const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      const fleet = fleets[Math.floor(Math.random() * fleets.length)];

      // Generate time values based on status
      let remainingDriveTime, remainingWorkTime, nextBreak, complianceScore, alertCount, violations, riskLevel;

      if (status === 'active') {
        const minutes = Math.floor(Math.random() * 540); // 0-9 hours
        remainingDriveTime = minutes;
        remainingWorkTime = Math.floor(Math.random() * 240);
        nextBreak = Math.max(0, 30 - Math.floor(Math.random() * 60));
        complianceScore = 70 + Math.floor(Math.random() * 30);
        alertCount = 0;
        violations = [];
        riskLevel = 'low';
      } else if (status === 'resting') {
        remainingDriveTime = 540; // 9 hours
        remainingWorkTime = 0;
        nextBreak = 0;
        complianceScore = 90 + Math.floor(Math.random() * 10);
        alertCount = 0;
        violations = [];
        riskLevel = 'low';
      } else if (status === 'near_limit') {
        remainingDriveTime = Math.floor(Math.random() * 30); // 0-30 min
        remainingWorkTime = Math.floor(Math.random() * 60);
        nextBreak = 0;
        complianceScore = 50 + Math.floor(Math.random() * 25);
        alertCount = 1;
        violations = [];
        riskLevel = 'medium';
      } else { // violation
        remainingDriveTime = -Math.floor(Math.random() * 60); // negative
        remainingWorkTime = -Math.floor(Math.random() * 120);
        nextBreak = -Math.floor(Math.random() * 30);
        complianceScore = 20 + Math.floor(Math.random() * 30);
        alertCount = Math.floor(Math.random() * 3) + 1;
        const numViolations = Math.floor(Math.random() * 3) + 1;
        violations = [];
        for (let v = 0; v < numViolations; v++) {
          const vType = violationTypes[Math.floor(Math.random() * (violationTypes.length - 1))];
          if (vType) violations.push(vType);
        }
        riskLevel = 'high';
      }

      drivers.push({
        id: `${country}-${String(i).padStart(4, '0')}`,
        name: `${firstName} ${lastName}`,
        fleet: fleet,
        country: country,
        city: city,
        status: status,
        statusLabel: status === 'active' ? 'Шофира' : status === 'resting' ? 'Почивка' : status === 'near_limit' ? 'Близо до лимит' : 'Нарушение',
        remainingDriveTime: remainingDriveTime,
        remainingWorkTime: remainingWorkTime,
        nextBreak: nextBreak,
        complianceScore: complianceScore,
        alertCount: alertCount,
        violations: violations,
        riskLevel: riskLevel,
        location: `${city}, ${country}`,
        // For expanded view
        todayDriving: Math.floor(Math.random() * 480),
        todayBreak: Math.floor(Math.random() * 120),
        weeklyDriving: Math.floor(Math.random() * 2400),
        coords: [40 + Math.random() * 10, 10 + Math.random() * 30]
      });
    }
    return drivers;
  }

  const allDrivers = generateDrivers(512);

  // DOM Elements
  const dTableBody = document.getElementById('drivers-full-table-body');
  const dSearch = document.getElementById('driver-search');
  const dStatusFilter = document.getElementById('driver-status-filter');
  const dFleetFilter = document.getElementById('driver-fleet-filter');
  const pageInfo = document.getElementById('page-info');
  const pageNumbers = document.getElementById('page-numbers');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');

  // KPI Elements
  const kpiActive = document.getElementById('kpi-active-drivers');
  const kpiResting = document.getElementById('kpi-resting-drivers');
  const kpiNearLimit = document.getElementById('kpi-near-limit');
  const kpiViolations = document.getElementById('kpi-violations');

  // Update KPI Stats
  function updateKPIs() {
    const active = allDrivers.filter(d => d.status === 'active').length;
    const resting = allDrivers.filter(d => d.status === 'resting').length;
    const nearLimit = allDrivers.filter(d => d.status === 'near_limit').length;
    const violations = allDrivers.filter(d => d.status === 'violation').length;

    if (kpiActive) kpiActive.textContent = active;
    if (kpiResting) kpiResting.textContent = resting;
    if (kpiNearLimit) kpiNearLimit.textContent = nearLimit;
    if (kpiViolations) kpiViolations.textContent = violations;
  }

  // Format time
  function formatTime(minutes) {
    if (minutes === null || minutes === undefined) return '-';
    const absMins = Math.abs(minutes);
    const hours = Math.floor(absMins / 60);
    const mins = absMins % 60;
    const sign = minutes < 0 ? '-' : '';
    return `${sign}${hours}ч ${mins}м`;
  }

  // Get status class
  function getStatusClass(status) {
    return status === 'active' ? 'green' : status === 'resting' ? 'gold' : status === 'near_limit' ? 'yellow' : 'red';
  }

  // Get progress bar class
  function getProgressClass(minutes) {
    if (minutes < 0) return 'red';
    if (minutes < 60) return 'red';
    if (minutes < 180) return 'yellow';
    return 'green';
  }

  // Calculate progress percentage
  function getProgressPercent(minutes, max = 540) {
    if (minutes < 0) return 100;
    return Math.min(100, (minutes / max) * 100);
  }

  // Apply all filters
  function applyDriverFilters() {
    let filtered = [...allDrivers];

    // Search filter
    if (dSearch && dSearch.value) {
      const term = dSearch.value.toLowerCase();
      filtered = filtered.filter(d =>
        d.name.toLowerCase().includes(term) ||
        d.id.toLowerCase().includes(term) ||
        d.city.toLowerCase().includes(term)
      );
    }

    // Status filter
    if (dStatusFilter && dStatusFilter.value !== 'all') {
      filtered = filtered.filter(d => d.status === dStatusFilter.value);
    }

    // Fleet filter
    if (dFleetFilter && dFleetFilter.value !== 'all') {
      const fleetMap = { 'bg': 'BG Fleet Hub', 'ro': 'RO East Division', 'west': 'EU West Ops' };
      filtered = filtered.filter(d => d.fleet === fleetMap[dFleetFilter.value]);
    }

    filteredDrivers = filtered;
    currentPage = 1; // Reset to first page when filters change
    renderDriversTable();
    updatePagination();
  }

  // Render table
  function renderDriversTable() {
    if (!dTableBody) return;
    dTableBody.innerHTML = '';

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredDrivers.length);
    const pageDrivers = filteredDrivers.slice(startIndex, endIndex);

    pageDrivers.forEach((d, index) => {
      const tr = document.createElement('tr');
      tr.className = 'driver-row';
      tr.dataset.driverId = d.id;
      tr.dataset.index = index;

      tr.innerHTML = `
                <td>
                    <div style="font-weight: 500;">${d.name}</div>
                    <div style="font-size: 13px; color: var(--text-muted);">${d.id}</div>
                </td>
                <td>${d.fleet}</td>
                <td>
                    <span class="country-badge">
                        <span class="flag">${getCountryFlag(d.country)}</span>
                        ${d.country}
                    </span>
                </td>
                <td>
                    <div class="status-with-indicator">
                        <span class="status-dot ${getStatusClass(d.status)}"></span>
                        <span class="status-badge badge-${d.status}">${d.statusLabel}</span>
                    </div>
                </td>
                <td>
                    <div class="time-progress">
                        <span class="time-text">${formatTime(d.remainingDriveTime)} / 9ч</span>
                        <div class="time-bar-bg">
                            <div class="time-bar-fill ${getProgressClass(d.remainingDriveTime)}" style="width: ${getProgressPercent(d.remainingDriveTime)}%"></div>
                        </div>
                    </div>
                </td>
                <td>
                    <div class="time-progress">
                        <span class="time-text">${formatTime(d.remainingWorkTime)} / 13ч</span>
                        <div class="time-bar-bg">
                            <div class="time-bar-fill ${getProgressClass(d.remainingWorkTime)}" style="width: ${getProgressPercent(d.remainingWorkTime, 780)}%"></div>
                        </div>
                    </div>
                </td>
                <td style="font-family: monospace; font-size: 13px;">${d.nextBreak > 0 ? d.nextBreak + ' мин' : d.nextBreak < 0 ? '-' + Math.abs(d.nextBreak) + ' мин' : 'Сега'}</td>
                <td>${d.location}</td>
                <td>
                    ${d.alertCount > 0 ? `<span class="alert-badge ${d.alertCount > 1 ? 'danger' : 'warning'}">${d.alertCount}</span>` : '<span style="color: var(--text-muted);">-</span>'}
                </td>
                <td>
                    <div class="quick-actions">
                        <button class="quick-action-btn" title="Преглед" onclick="viewDriver('${d.id}')"><i class="ph ph-eye"></i></button>
                        <button class="quick-action-btn" title="Съобщение" onclick="messageDriver('${d.id}')"><i class="ph ph-chat-circle"></i></button>
                        <button class="quick-action-btn" title="Маршрут" onclick="assignRoute('${d.id}')"><i class="ph ph-path"></i></button>
                        <button class="quick-action-btn alert-btn" title="Принудителна почивка" onclick="forceBreak('${d.id}')"><i class="ph ph-warning"></i></button>
                    </div>
                </td>
            `;

      // Click to expand
      tr.addEventListener('click', (e) => {
        if (e.target.closest('.quick-actions')) return;
        toggleDriverDetails(tr, d);
      });

      dTableBody.appendChild(tr);

      // Add expandable details row
      const detailsRow = document.createElement('tr');
      detailsRow.className = 'expandable-details';
      detailsRow.id = `details-${d.id}`;

      const drivingPercent = (d.todayDriving / 540) * 100;
      const breakPercent = (d.todayBreak / 60) * 100;

      detailsRow.innerHTML = `
                <td colspan="10">
                    <div class="driver-details-content">
                        <div class="detail-section">
                            <h4><i class="ph ph-clock"></i> Дневна активност</h4>
                            <div class="timeline-bar">
                                <div class="timeline-segment driving" style="width: ${drivingPercent}%"></div>
                                <div class="timeline-segment break" style="width: ${breakPercent}%"></div>
                                <div class="timeline-segment available" style="width: ${100 - drivingPercent - breakPercent}%"></div>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: var(--text-muted);">
                                <span>Шофиране: ${Math.floor(d.todayDriving / 60)}ч ${d.todayDriving % 60}м</span>
                                <span>Почивка: ${d.todayBreak} мин</span>
                            </div>
                        </div>
                        <div class="detail-section">
                            <h4><i class="ph ph-warning-circle"></i> Нарушения</h4>
                            <div class="violation-list">
                                ${d.violations.length > 0 ? d.violations.map(v => `<div class="violation-item"><i class="ph ph-x-circle"></i> ${v}</div>`).join('') : '<span style="color: var(--accent-green); font-size: 13px;">Няма нарушения</span>'}
                            </div>
                        </div>
                        <div class="detail-section">
                            <h4><i class="ph ph-map-pin"></i> Местоположение</h4>
                            <div class="location-info">
                                <span class="city">${d.city}, ${d.country}</span>
                                <span class="coords">${d.coords[0].toFixed(4)}°N, ${d.coords[1].toFixed(4)}°E</span>
                            </div>
                        </div>
                        <div class="detail-section">
                            <h4><i class="ph ph-chart-line"></i> Седмична статистика</h4>
                            <div style="font-size: 13px;">
                                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                                    <span style="color: var(--text-muted);">Шофиране:</span>
                                    <span>${Math.floor(d.weeklyDriving / 60)}ч ${d.weeklyDriving % 60}м</span>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <span style="color: var(--text-muted);">Риск:</span>
                                    <span style="color: ${d.riskLevel === 'high' ? 'var(--accent-red)' : d.riskLevel === 'medium' ? '#fb923c' : 'var(--accent-green)'};">${d.riskLevel === 'high' ? 'Висок' : d.riskLevel === 'medium' ? 'Среден' : 'Нисък'}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </td>
            `;

      dTableBody.appendChild(detailsRow);
    });

    if (pageDrivers.length === 0) {
      dTableBody.innerHTML = `<tr><td colspan="10" class="empty-state"><i class="ph ph-user-circle"></i><p>Няма намерени шофьори според зададените критерии</p></td></tr>`;
    }
  }

  // Toggle driver details
  function toggleDriverDetails(row, driver) {
    const wasExpanded = row.classList.contains('expanded');

    // Close all other expanded rows
    document.querySelectorAll('.driver-row.expanded').forEach(r => {
      r.classList.remove('expanded');
      const detailsId = r.dataset.driverId;
      const detailsRow = document.getElementById(`details-${detailsId}`);
      if (detailsRow) detailsRow.style.display = 'none';
    });

    // Toggle current row
    if (!wasExpanded) {
      row.classList.add('expanded');
      const detailsRow = document.getElementById(`details-${driver.id}`);
      if (detailsRow) detailsRow.style.display = 'table-row';
    }
  }

  // Update pagination
  function updatePagination() {
    if (!pageInfo || !pageNumbers) return;

    const totalItems = filteredDrivers.length;
    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
    const startItem = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

    // Update page info
    pageInfo.textContent = `Показване на ${startItem} до ${endItem} от общо ${totalItems} записа`;

    // Update page numbers
    pageNumbers.innerHTML = '';

    // Generate page numbers with ellipsis
    const maxVisiblePages = 7;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    // First page
    if (startPage > 1) {
      const firstBtn = document.createElement('button');
      firstBtn.className = 'page-btn';
      firstBtn.textContent = '1';
      firstBtn.addEventListener('click', () => changePage(1));
      pageNumbers.appendChild(firstBtn);

      if (startPage > 2) {
        const dots = document.createElement('span');
        dots.className = 'page-dots';
        dots.textContent = '...';
        pageNumbers.appendChild(dots);
      }
    }

    // Visible pages
    for (let i = startPage; i <= endPage; i++) {
      const btn = document.createElement('button');
      btn.className = `page-btn ${i === currentPage ? 'active' : ''}`;
      btn.textContent = i;
      btn.addEventListener('click', () => changePage(i));
      pageNumbers.appendChild(btn);
    }

    // Last page
    if (endPage < totalPages) {
      if (endPage < totalPages - 1) {
        const dots = document.createElement('span');
        dots.className = 'page-dots';
        dots.textContent = '...';
        pageNumbers.appendChild(dots);
      }

      const lastBtn = document.createElement('button');
      lastBtn.className = 'page-btn';
      lastBtn.textContent = totalPages;
      lastBtn.addEventListener('click', () => changePage(totalPages));
      pageNumbers.appendChild(lastBtn);
    }

    // Update prev/next buttons
    if (prevBtn) {
      prevBtn.classList.toggle('disabled', currentPage === 1);
      prevBtn.disabled = currentPage === 1;
    }
    if (nextBtn) {
      nextBtn.classList.toggle('disabled', currentPage === totalPages || totalPages === 0);
      nextBtn.disabled = currentPage === totalPages || totalPages === 0;
    }
  }

  // Change page
  function changePage(page) {
    const totalPages = Math.ceil(filteredDrivers.length / ITEMS_PER_PAGE);
    if (page < 1 || page > totalPages) return;

    currentPage = page;
    renderDriversTable();
    updatePagination();

    // Scroll to top of table
    const tableContainer = document.querySelector('.full-width-table .table-container');
    if (tableContainer) tableContainer.scrollTop = 0;
  }

  // Get country flag emoji
  function getCountryFlag(code) {
    const flags = {
      'BG': '🇧🇬', 'RO': '🇷🇴', 'DE': '🇩🇪', 'PL': '🇵🇱', 'FR': '🇫🇷',
      'ES': '🇪🇸', 'IT': '🇮🇹', 'NL': '🇳🇱', 'BE': '🇧🇪', 'AT': '🇦🇹',
      'CZ': '🇨🇿', 'HU': '🇭🇺', 'DK': '🇩🇰', 'SE': '🇸🇪'
    };
    return flags[code] || '🌍';
  }

  // Quick action functions
  window.viewDriver = function (driverId) {
    const driver = allDrivers.find(d => d.id === driverId);
    if (driver) {
      createToast(`Отваряне на профил на шофьор: ${driver.name}`);
    }
  };

  window.messageDriver = function (driverId) {
    const driver = allDrivers.find(d => d.id === driverId);
    if (driver) {
      createToast(`Изпращане на съобщение до: ${driver.name}`);
    }
  };

  window.assignRoute = function (driverId) {
    const driver = allDrivers.find(d => d.id === driverId);
    if (driver) {
      createToast(`Задаване на маршрут за: ${driver.name}`);
    }
  };

  window.forceBreak = function (driverId) {
    const driver = allDrivers.find(d => d.id === driverId);
    if (driver) {
      createToast(`⚠️ Изпратено предупреждение за почивка до: ${driver.name}`);
    }
  };

  // Initialize
  if (dTableBody) {
    updateKPIs();
    applyDriverFilters(); // This will set filteredDrivers and render

    // Event listeners
    if (dSearch) {
      dSearch.addEventListener('input', debounce(applyDriverFilters, 300));
    }
    if (dStatusFilter) {
      dStatusFilter.addEventListener('change', applyDriverFilters);
    }
    if (dFleetFilter) {
      dFleetFilter.addEventListener('change', applyDriverFilters);
    }

    // Pagination buttons
    if (prevBtn) {
      prevBtn.addEventListener('click', () => changePage(currentPage - 1));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => changePage(currentPage + 1));
    }
  }

  // Debounce helper
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

});
