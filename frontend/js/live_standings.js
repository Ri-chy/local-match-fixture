        // Live data populated from backend API
        let teamsData = [];

        const API_BASE = 'http://localhost:3000';

        let currentFilter = 'all';
        let currentView = 'full';
        let autoRefreshEnabled = true;
        let refreshInterval;

        function getZoneColor(zone) {
            switch (zone) {
                case 'promotion': return 'border-l-4 border-success bg-success-50';
                case 'safe': return 'border-l-4 border-primary bg-primary-50';
                case 'mid': return 'border-l-4 border-warning bg-warning-50';
                case 'relegation': return 'border-l-4 border-error bg-error-50';
                default: return 'border-l-4 border-border bg-surface';
            }
        }

        function getFormBadge(result) {
            const colors = {
                'W': 'bg-success text-white',
                'D': 'bg-warning text-white',
                'L': 'bg-error text-white'
            };
            return `<span class="inline-flex items-center justify-center w-6 h-6 text-xs font-bold rounded-full ${colors[result] || 'bg-border text-text-secondary'}">${result}</span>`;
        }

        function renderDesktopTable() {
            const tbody = document.getElementById('standingsBody');
            let filteredData = filterData(teamsData);
            
            tbody.innerHTML = filteredData.map(team => `
                <tr class="hover:bg-background cursor-pointer team-row ${getZoneColor(team.zone)}" data-team="${team.team}">
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-text-primary">
                        ${team.pos}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap">
                        <div class="text-sm font-medium text-text-primary">${team.team}</div>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.mp}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.w}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.d}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.l}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.gf}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center">${team.ga}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-text-primary text-center font-medium ${team.gd >= 0 ? 'text-success' : 'text-error'}">
                        ${team.gd >= 0 ? '+' : ''}${team.gd}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-bold text-text-primary text-center">${team.pts}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-center">
                        <div class="flex justify-center space-x-1">
                            ${team.form.map(result => getFormBadge(result)).join('')}
                        </div>
                    </td>
                </tr>
            `).join('');

            // Add click event listeners
            document.querySelectorAll('.team-row').forEach(row => {
                row.addEventListener('click', () => {
                    const teamName = row.dataset.team;
                    showTeamDetails(teamName);
                });
            });
        }

        function renderMobileView() {
            const container = document.getElementById('mobileStandings');
            let filteredData = filterData(teamsData);
            
            container.innerHTML = filteredData.map(team => `
                <div class="p-4 team-card ${getZoneColor(team.zone)} cursor-pointer" data-team="${team.team}">
                    <div class="flex items-center justify-between mb-3">
                        <div class="flex items-center space-x-3">
                            <span class="flex-shrink-0 w-8 h-8 bg-primary text-white text-sm font-bold rounded-full flex items-center justify-center">
                                ${team.pos}
                            </span>
                            <div>
                                <h4 class="font-medium text-text-primary">${team.team}</h4>
                                <p class="text-xs text-text-secondary">${team.mp} matches played</p>
                            </div>
                        </div>
                        <div class="text-right">
                            <p class="text-xl font-bold text-text-primary">${team.pts}</p>
                            <p class="text-xs text-text-secondary">points</p>
                        </div>
                    </div>
                    
                    <div class="grid grid-cols-3 gap-4 text-center text-sm">
                        <div>
                            <p class="text-text-secondary">Record</p>
                            <p class="font-medium text-text-primary">${team.w}-${team.d}-${team.l}</p>
                        </div>
                        <div>
                            <p class="text-text-secondary">Goals</p>
                            <p class="font-medium text-text-primary">${team.gf}-${team.ga}</p>
                        </div>
                        <div>
                            <p class="text-text-secondary">Diff</p>
                            <p class="font-medium ${team.gd >= 0 ? 'text-success' : 'text-error'}">
                                ${team.gd >= 0 ? '+' : ''}${team.gd}
                            </p>
                        </div>
                    </div>
                    
                    <div class="mt-3 flex justify-center space-x-1">
                        ${team.form.map(result => getFormBadge(result)).join('')}
                    </div>
                </div>
            `).join('');

            // Add click event listeners for mobile cards
            document.querySelectorAll('.team-card').forEach(card => {
                card.addEventListener('click', () => {
                    const teamName = card.dataset.team;
                    showTeamDetails(teamName);
                });
            });
        }

        function filterData(data) {
            let filtered = [...data];
            
            // Apply view filter
            switch (currentView) {
                case 'top6':
                    filtered = filtered.slice(0, 6);
                    break;
                case 'bottom6':
                    filtered = filtered.slice(-6);
                    break;
                case 'promotion':
                    filtered = filtered.filter(team => team.zone === 'promotion');
                    break;
                case 'relegation':
                    filtered = filtered.filter(team => team.zone === 'relegation');
                    break;
            }
            
            return filtered;
        }

        function showTeamDetails(teamName) {
            const team = teamsData.find(t => t.team === teamName);
            if (!team) return;

            document.getElementById('modalTeamName').textContent = team.team;
            document.getElementById('modalContent').innerHTML = `
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="space-y-4">
                        <h4 class="font-semibold text-text-primary">League Position</h4>
                        <div class="bg-background rounded-lg p-4">
                            <div class="text-center">
                                <div class="text-3xl font-bold text-primary">${team.pos}</div>
                                <div class="text-sm text-text-secondary">Position</div>
                            </div>
                        </div>
                        
                        <h4 class="font-semibold text-text-primary">Performance</h4>
                        <div class="space-y-2">
                            <div class="flex justify-between">
                                <span class="text-text-secondary">Matches Played</span>
                                <span class="font-medium">${team.mp}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-text-secondary">Points</span>
                                <span class="font-bold text-primary">${team.pts}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-text-secondary">Goal Difference</span>
                                <span class="font-medium ${team.gd >= 0 ? 'text-success' : 'text-error'}">
                                    ${team.gd >= 0 ? '+' : ''}${team.gd}
                                </span>
                            </div>
                        </div>
                    </div>
                    
                    <div class="space-y-4">
                        <h4 class="font-semibold text-text-primary">Match Record</h4>
                        <div class="grid grid-cols-3 gap-4">
                            <div class="text-center bg-success-50 rounded-lg p-3">
                                <div class="text-xl font-bold text-success">${team.w}</div>
                                <div class="text-xs text-text-secondary">Wins</div>
                            </div>
                            <div class="text-center bg-warning-50 rounded-lg p-3">
                                <div class="text-xl font-bold text-warning">${team.d}</div>
                                <div class="text-xs text-text-secondary">Draws</div>
                            </div>
                            <div class="text-center bg-error-50 rounded-lg p-3">
                                <div class="text-xl font-bold text-error">${team.l}</div>
                                <div class="text-xs text-text-secondary">Losses</div>
                            </div>
                        </div>
                        
                        <h4 class="font-semibold text-text-primary">Goals</h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div class="text-center bg-primary-50 rounded-lg p-3">
                                <div class="text-xl font-bold text-primary">${team.gf}</div>
                                <div class="text-xs text-text-secondary">Goals For</div>
                            </div>
                            <div class="text-center bg-background rounded-lg p-3">
                                <div class="text-xl font-bold text-text-primary">${team.ga}</div>
                                <div class="text-xs text-text-secondary">Goals Against</div>
                            </div>
                        </div>
                        
                        <h4 class="font-semibold text-text-primary">Recent Form</h4>
                        <div class="flex justify-center space-x-2">
                            ${team.form.map(result => getFormBadge(result)).join('')}
                        </div>
                    </div>
                </div>
            `;
            
            document.getElementById('teamModal').classList.remove('hidden');
        }

        function updateLastUpdated() {
            const now = new Date();
            const timeString = now.toLocaleString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            const el = document.getElementById('lastUpdated');
            if (el) {
                el.textContent = `Last updated: ${timeString}`;
            }
        }

        async function loadStandings() {
            const refreshBtn = document.getElementById('refreshBtn');
            const icon = refreshBtn ? refreshBtn.querySelector('svg') : null;
            if (icon) icon.classList.add('animate-spin');
            try {
                const res = await fetch(`${API_BASE}/api/dashboard/standings`);
                if (!res.ok) throw new Error('Failed to load standings');
                const rows = await res.json();
                // Map backend rows to UI model
                const mapped = rows.map((r, idx, arr) => {
                    const position = idx + 1;
                    const bottomThreshold = arr.length >= 12 ? arr.length - 1 : arr.length; // bottom 2 if >=12 teams
                    let zone = 'safe';
                    if (position <= 2) zone = 'promotion';
                    else if (position >= Math.max(arr.length - 1, 1)) zone = 'relegation';
                    return {
                        pos: position,
                        team: r.team_name,
                        mp: r.played,
                        w: r.won,
                        d: r.drawn,
                        l: r.lost,
                        gf: r.goals_for,
                        ga: r.goals_against,
                        gd: r.goal_difference,
                        pts: r.points,
                        form: [],
                        zone
                    };
                });
                teamsData = mapped;
                updateLastUpdated();
                renderDesktopTable();
                renderMobileView();
            } catch (e) {
                console.error(e);
            } finally {
                if (icon) {
                    setTimeout(() => icon.classList.remove('animate-spin'), 600);
                }
            }
        }

        function refreshData() {
            loadStandings();
        }

        function exportData() {
            // Simple CSV export simulation
            const csvContent = [
                ['Position', 'Team', 'MP', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'].join(','),
                ...teamsData.map(team => [
                    team.pos, team.team, team.mp, team.w, team.d, team.l, 
                    team.gf, team.ga, team.gd, team.pts
                ].join(','))
            ].join('\n');
            
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'league_standings.csv';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }

        // Event Listeners
        const refreshBtnEl = document.getElementById('refreshBtn');
        if (refreshBtnEl) refreshBtnEl.addEventListener('click', refreshData);
        const exportBtnEl = document.getElementById('exportBtn');
        if (exportBtnEl) exportBtnEl.addEventListener('click', exportData);
        
        document.getElementById('backBtn').addEventListener('click', () => {
            window.history.back();
        });

        const divisionFilterEl = document.getElementById('divisionFilter');
        if (divisionFilterEl) {
            divisionFilterEl.addEventListener('change', (e) => {
                currentFilter = e.target.value;
                renderDesktopTable();
                renderMobileView();
            });
        }

        const viewFilterEl = document.getElementById('viewFilter');
        if (viewFilterEl) {
            viewFilterEl.addEventListener('change', (e) => {
                currentView = e.target.value;
                renderDesktopTable();
                renderMobileView();
            });
        }

        // Auto refresh toggle
        document.getElementById('autoRefreshToggle').addEventListener('click', (e) => {
            autoRefreshEnabled = !autoRefreshEnabled;
            const toggle = e.target.closest('button');
            const slider = toggle.querySelector('span');
            
            if (autoRefreshEnabled) {
                toggle.classList.remove('bg-border');
                toggle.classList.add('bg-success');
                slider.classList.remove('translate-x-1');
                slider.classList.add('translate-x-6');
                startAutoRefresh();
            } else {
                toggle.classList.remove('bg-success');
                toggle.classList.add('bg-border');
                slider.classList.remove('translate-x-6');
                slider.classList.add('translate-x-1');
                stopAutoRefresh();
            }
        });

        // Modal controls
        document.getElementById('closeModal').addEventListener('click', () => {
            document.getElementById('teamModal').classList.add('hidden');
        });

        document.getElementById('teamModal').addEventListener('click', (e) => {
            if (e.target.id === 'teamModal') {
                document.getElementById('teamModal').classList.add('hidden');
            }
        });

        function startAutoRefresh() {
            refreshInterval = setInterval(refreshData, 30000); // 30 seconds
        }

        function stopAutoRefresh() {
            if (refreshInterval) {
                clearInterval(refreshInterval);
            }
        }

        // Initialize
        document.addEventListener('DOMContentLoaded', () => {
            loadStandings();
            
            if (autoRefreshEnabled) {
                startAutoRefresh();
            }
        });

        // Cleanup on page unload
        window.addEventListener('beforeunload', () => {
            stopAutoRefresh();
        });