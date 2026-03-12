document.addEventListener('DOMContentLoaded', () => {

    // --- 1. Real-time Clock ---
    const clockEl = document.getElementById('clock-text');
    const updateClock = () => {
        const now = new Date();
        const options = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' };
        if(clockEl) clockEl.textContent = now.toLocaleDateString('bg-BG', options) + ' EET';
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
            if(item.tagName === 'A') e.preventDefault();
            
            // Skip if it doesn't have a target
            const targetId = item.getAttribute('data-target');
            if(!targetId) return;

            // Update active nav styling (only if it's a sidebar nav item)
            if (item.classList.contains('nav-item')) {
                const currentActiveNav = document.querySelector('.nav-item.active');
                if(currentActiveNav) currentActiveNav.classList.remove('active');
                item.classList.add('active');
            } else {
                // If clicked from outside sidebar (like header profile), remove sidebar active states
                const currentActiveNav = document.querySelector('.nav-item.active');
                if(currentActiveNav) currentActiveNav.classList.remove('active');
            }
            
            // Hide all views, show targeted view
            document.querySelectorAll('.view-section').forEach(view => {
                view.classList.remove('active');
            });
            const targetView = document.getElementById(targetId);
            if(targetView) {
                targetView.classList.add('active');
                
                // If map view is opened, trigger resize to prevent rendering bugs
                if(targetId === 'view-overview') {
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
        dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '© CartoDB' }),
        light: L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '© CartoDB' }),
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '© Esri' })
    };

    const map = L.map('eu-map', {
        zoomControl: true, 
        attributionControl: false,
        layers: [mapLayers.dark] // Default
    }).setView([50.1657, 12.4515], 4.2);

    // Map Style Switcher
    const styleSelect = document.getElementById('map-style-select');
    if(styleSelect) {
        styleSelect.addEventListener('change', (e) => {
            Object.values(mapLayers).forEach(layer => map.removeLayer(layer));
            mapLayers[e.target.value].addTo(map);
        });
    }

    const createPin = (colorClass) => {
        return L.divIcon({
            className: `custom-pin ${colorClass}`,
            html: '<div class="pulse-ring"></div><div class="core"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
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
        if(!tbody) return;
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
                if(mapMarkers[v.id]) {
                    mapMarkers[v.id].openPopup();
                    tr.classList.add('highlighted');
                }
            });
            tr.addEventListener('mouseleave', () => {
                if(mapMarkers[v.id]) {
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

    if(filterSelect) {
        filterSelect.addEventListener('change', (e) => {
            renderTable(e.target.value);
            createToast('Филтърът е приложен.');
        });
    }

    // Simulate real-time updates (Randomly increase active violations occasionally)
    setInterval(() => {
        if(Math.random() > 0.8) {
             const activeVEl = document.getElementById('active-violations-count');
             if(activeVEl) {
                 let count = parseInt(activeVEl.textContent.replace('+',''));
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
                    y: { min: 90, max: 100, grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false }, ticks: { stepSize: 2, font: { size: 11 }, callback: function(value) { return value + '%'; } } }
                }
            }
        });
    }


    // --- 7. Full Drivers View Logic ---
    const fullDriversData = [
        { id: 'BG-7283', name: 'M. Dubois', fleet: 'BG Fleet Hub', status: 'active', statusLabel: 'Шофира', time: '6ч 30м', score: 98, scoreColor: '#22c55e' },
        { id: 'PL-0112', name: 'J. Kowalski', fleet: 'EU West Ops', status: 'resting', statusLabel: 'Почивка', time: '0ч 0м', score: 100, scoreColor: '#22c55e' },
        { id: 'DE-4410', name: 'H. Müller', fleet: 'EU West Ops', status: 'active', statusLabel: 'Шофира', time: '1ч 15м', score: 65, scoreColor: '#eab308' },
        { id: 'ES-1982', name: 'C. Garcia', fleet: 'RO East Division', status: 'violation', statusLabel: 'Нарушение', time: '-0ч 30м', score: 42, scoreColor: '#ef4444' },
        { id: 'RO-5055', name: 'A. Popescu', fleet: 'RO East Division', status: 'resting', statusLabel: 'Почивка', time: '0ч 0м', score: 95, scoreColor: '#22c55e' },
        { id: 'CZ-3321', name: 'P. Novak', fleet: 'BG Fleet Hub', status: 'active', statusLabel: 'Шофира', time: '4ч 45м', score: 88, scoreColor: '#22c55e' },
        { id: 'HU-9901', name: 'L. Farkas', fleet: 'EU West Ops', status: 'resting', statusLabel: 'Почивка', time: '0ч 0м', score: 99, scoreColor: '#22c55e' }
    ];

    const dTableBody = document.getElementById('drivers-full-table-body');
    const dSearch = document.getElementById('driver-search');
    const dStatusFilter = document.getElementById('driver-status-filter');
    const dFleetFilter = document.getElementById('driver-fleet-filter');

    const renderFullDriversTable = () => {
        if(!dTableBody) return;
        dTableBody.innerHTML = '';
        
        let filtered = fullDriversData;
        
        // Search Filter
        if(dSearch && dSearch.value) {
            const term = dSearch.value.toLowerCase();
            filtered = filtered.filter(d => d.name.toLowerCase().includes(term) || d.id.toLowerCase().includes(term));
        }
        
        // Status Filter
        if(dStatusFilter && dStatusFilter.value !== 'all') {
            filtered = filtered.filter(d => d.status === dStatusFilter.value);
        }

        // Fleet Filter
        if(dFleetFilter && dFleetFilter.value !== 'all') {
             const fleetMap = { 'bg': 'BG Fleet Hub', 'ro': 'RO East Division', 'west': 'EU West Ops' };
             filtered = filtered.filter(d => d.fleet === fleetMap[dFleetFilter.value]);
        }

        filtered.forEach(d => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>
                    <div style="font-weight: 500;">${d.name}</div>
                    <div style="font-size: 13px; color: var(--text-muted);">${d.id}</div>
                </td>
                <td>${d.fleet}</td>
                <td><span class="status-badge badge-${d.status}">${d.statusLabel}</span></td>
                <td style="font-family: monospace; font-size: 14px;">${d.time}</td>
                <td>
                    <div class="progress-cell">
                        <div class="bg-bar"><div class="fill-bar" style="width: ${d.score}%; background-color: ${d.scoreColor};"></div></div>
                        <span class="score-text" style="color: ${d.scoreColor}">${d.score}%</span>
                    </div>
                </td>
                <td>
                    <div class="table-actions">
                        <button class="action-btn" title="Редактиране"><i class="ph ph-pencil-simple"></i></button>
                        <button class="action-btn" title="Още"><i class="ph ph-dots-three-outline-vertical"></i></button>
                    </div>
                </td>
            `;
            dTableBody.appendChild(tr);
        });
        
        if(filtered.length === 0) {
            dTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 40px; color: var(--text-muted);">Няма намерени резултати.</td></tr>`;
        }
    };

    if(dTableBody) {
        renderFullDriversTable();
        
        if(dSearch) dSearch.addEventListener('input', renderFullDriversTable);
        if(dStatusFilter) dStatusFilter.addEventListener('change', renderFullDriversTable);
        if(dFleetFilter) dFleetFilter.addEventListener('change', renderFullDriversTable);
    }

});
