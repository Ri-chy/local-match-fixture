   // DOM Elements
   const userMenuButton = document.getElementById('userMenuButton');
   const userDropdown = document.getElementById('userDropdown');
   const mobileMenuButton = document.getElementById('mobileMenuButton');
   const mobileMenu = document.getElementById('mobileMenu');
   const searchInput = document.getElementById('searchFixtures');
   const filterSelect = document.getElementById('fixtureFilter');
   const resetButton = document.getElementById('resetFilters');
   const fixturesTableBody = document.getElementById('fixturesTableBody');
   const mobileFixtures = document.getElementById('mobileFixtures');
   const emptyState = document.getElementById('emptyState');

   // User Menu Toggle
   userMenuButton.addEventListener('click', function(e) {
       e.stopPropagation();
       userDropdown.classList.toggle('hidden');
   });

   // Mobile Menu Toggle
   mobileMenuButton.addEventListener('click', function() {
       mobileMenu.classList.toggle('hidden');
   });

   // Close dropdowns when clicking outside
   document.addEventListener('click', function(e) {
       if (!userMenuButton.contains(e.target)) {
           userDropdown.classList.add('hidden');
       }
   });

  // Sign out handler
  const signOutLink = document.getElementById('signOutLink');
  if (signOutLink) {
      signOutLink.addEventListener('click', async function() {
          try {
              const token = sessionStorage.getItem('authToken');
              if (token) {
                  await fetch(`${API_BASE}/auth/logout`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ token })
                  }).catch(() => {});
              }
          } finally {
              sessionStorage.clear();
              window.location.href = 'login.html';
          }
      });
  }

   // Search and Filter Functionality
   function filterFixtures() {
       const searchTerm = searchInput.value.toLowerCase();
       const filterValue = filterSelect.value;
       const fixtureRows = document.querySelectorAll('.fixture-row');
       const fixtureCards = document.querySelectorAll('.fixture-card');
       let visibleCount = 0;

       // Filter table rows
       fixtureRows.forEach(row => {
           const matchText = row.textContent.toLowerCase();
           const status = row.dataset.status;
           const venue = row.dataset.venue;
           
           let showRow = true;

           // Apply search filter
           if (searchTerm && !matchText.includes(searchTerm)) {
               showRow = false;
           }

           // Apply status/venue filter
           if (filterValue !== 'all') {
               if (filterValue === 'upcoming' && status !== 'upcoming') showRow = false;
               if (filterValue === 'completed' && status !== 'completed') showRow = false;
               if (filterValue === 'home' && venue !== 'home') showRow = false;
               if (filterValue === 'away' && venue !== 'away') showRow = false;
           }

           if (showRow) {
               row.style.display = '';
               visibleCount++;
           } else {
               row.style.display = 'none';
           }
       });

       // Filter mobile cards
       fixtureCards.forEach(card => {
           const matchText = card.textContent.toLowerCase();
           const status = card.dataset.status;
           const venue = card.dataset.venue;
           
           let showCard = true;

           if (searchTerm && !matchText.includes(searchTerm)) {
               showCard = false;
           }

           if (filterValue !== 'all') {
               if (filterValue === 'upcoming' && status !== 'upcoming') showCard = false;
               if (filterValue === 'completed' && status !== 'completed') showCard = false;
               if (filterValue === 'home' && venue !== 'home') showCard = false;
               if (filterValue === 'away' && venue !== 'away') showCard = false;
           }

           card.style.display = showCard ? '' : 'none';
       });

       // Show/hide empty state
       if (visibleCount === 0) {
           emptyState.classList.remove('hidden');
           fixturesTableBody.parentElement.style.display = 'none';
           mobileFixtures.style.display = 'none';
       } else {
           emptyState.classList.add('hidden');
           fixturesTableBody.parentElement.style.display = '';
           mobileFixtures.style.display = '';
       }
   }

   // Event listeners for search and filter
   searchInput.addEventListener('input', filterFixtures);
   filterSelect.addEventListener('change', filterFixtures);

   // Reset filters
   resetButton.addEventListener('click', function() {
       searchInput.value = '';
       filterSelect.value = 'all';
       filterFixtures();
   });

  const API_BASE = 'http://localhost:3000/api';

  // Fetch and render team summary and fixtures
  async function loadDashboard() {
      const token = sessionStorage.getItem('authToken');
      if (!token) return;

      const headers = { 'Authorization': `Bearer ${token}` };

      try {
          // Load team info
          const teamRes = await fetch(`${API_BASE}/team/my-team`, { headers });
          if (teamRes.ok) {
              const data = await teamRes.json();
              const teamNameEl = document.getElementById('teamName');
              const teamMetaEl = document.getElementById('teamMeta');
              const leaguePosEl = document.getElementById('leaguePosition');
              const statPlayed = document.getElementById('statPlayed');
              const statWon = document.getElementById('statWon');
              const statDrawn = document.getElementById('statDrawn');
              const statLost = document.getElementById('statLost');
              const statPoints = document.getElementById('statPoints');
              const statGF = document.getElementById('statGF');
              const statGA = document.getElementById('statGA');

              teamNameEl.textContent = data.team?.name || 'My Team';
              const founded = data.team?.founded_year ? `Founded ${data.team.founded_year}` : '';
              const ground = data.team?.home_ground ? `• ${data.team.home_ground}` : '';
              teamMetaEl.textContent = `${founded} ${ground}`.trim();
              leaguePosEl.textContent = data.leaguePosition ? `${data.leaguePosition}${ordinalSuffix(data.leaguePosition)}` : '-';
              // Fill from standings snapshot if available
              if (data.standings) {
                  statPlayed.textContent = data.standings.played;
                  statWon.textContent = data.standings.won;
                  statDrawn.textContent = data.standings.drawn;
                  statLost.textContent = data.standings.lost;
                  statPoints.textContent = data.standings.points;
                  statGF.textContent = data.standings.goals_for;
                  statGA.textContent = data.standings.goals_against;
              }

              // Always attempt a lightweight fallback using fixtures in case standings table hasn't been built yet
              const fallbackNeeded = !data.standings;
              const myTeamName = data.team?.name || '';
              // Load fixtures next and compute fallback if required
              const fixRes = await fetch(`${API_BASE}/team/my-fixtures`, { headers });
              const fixtures = fixRes.ok ? await fixRes.json() : [];
              renderFixtures(fixtures);

              if (fallbackNeeded && Array.isArray(fixtures) && fixtures.length) {
                  let played = 0;
                  let won = 0;
                  let drawn = 0;
                  let lost = 0;
                  let goalsFor = 0;
                  let goalsAgainst = 0;

                  fixtures.forEach((f) => {
                      const isCompleted = f.status === 'completed';
                      if (!isCompleted) return;
                      if (typeof f.home_score !== 'number' || typeof f.away_score !== 'number') return;

                      played += 1;
                      const isHome = f.my_venue === 'home';
                      const myGoals = isHome ? f.home_score : f.away_score;
                      const oppGoals = isHome ? f.away_score : f.home_score;
                      goalsFor += myGoals;
                      goalsAgainst += oppGoals;
                      if (myGoals > oppGoals) won += 1;
                      else if (myGoals === oppGoals) drawn += 1;
                      else lost += 1;
                  });

                  const points = won * 3 + drawn * 1;

                  // Only update DOM if we actually computed something
                  if (played > 0) {
                      statPlayed.textContent = played;
                      statWon.textContent = won;
                      statDrawn.textContent = drawn;
                      statLost.textContent = lost;
                      statPoints.textContent = points;
                      statGF.textContent = goalsFor;
                      statGA.textContent = goalsAgainst;
                  }
              }
          }
      } catch (e) {
          // eslint-disable-next-line no-console
          console.error('Failed loading dashboard', e);
      }
  }

  function ordinalSuffix(n) {
      const j = n % 10, k = n % 100;
      if (j === 1 && k !== 11) return 'st';
      if (j === 2 && k !== 12) return 'nd';
      if (j === 3 && k !== 13) return 'rd';
      return 'th';
  }

  function renderFixtures(rows) {
      fixturesTableBody.innerHTML = '';
      const mobileContainer = document.getElementById('mobileFixtures');
      mobileContainer.innerHTML = '';

      if (!rows || rows.length === 0) {
          emptyState.classList.remove('hidden');
          fixturesTableBody.parentElement.style.display = 'none';
          mobileContainer.style.display = 'none';
          return;
      }

      emptyState.classList.add('hidden');
      fixturesTableBody.parentElement.style.display = '';

      rows.forEach((f) => {
          const dt = new Date(f.scheduled_at);
          const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          const timeStr = dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          const isCompleted = f.status === 'completed';
          const statusClasses = isCompleted ? 'bg-success-100 text-success-800' : 'bg-warning-100 text-warning-800';
          const myVenue = f.my_venue || 'home';
          const vsText = `${f.home_team} vs ${f.away_team}`;
          const initials = (myVenue === 'home' ? f.home_team : f.away_team).split(' ').map(w => w[0]).join('').substring(0,2);
          const resultText = (typeof f.home_score === 'number' && typeof f.away_score === 'number') ? `${f.home_score}-${f.away_score}` : '-';

          // Table row
          const tr = document.createElement('tr');
          tr.className = 'hover:bg-primary-50 transition-standard fixture-row';
          tr.dataset.status = isCompleted ? 'completed' : 'upcoming';
          tr.dataset.venue = myVenue;
          tr.innerHTML = `
              <td class="px-6 py-4 whitespace-nowrap">
                  <div class="text-sm font-medium text-text-primary">${dateStr}</div>
                  <div class="text-sm text-text-secondary">${timeStr}</div>
              </td>
              <td class="px-6 py-4">
                  <div class="flex items-center">
                      <div class="flex-shrink-0 w-8 h-8 ${myVenue === 'home' ? 'bg-primary-100' : 'bg-secondary-100'} rounded-full flex items-center justify-center mr-3">
                          <span class="text-xs font-medium ${myVenue === 'home' ? 'text-primary' : 'text-secondary'}">${initials}</span>
                      </div>
                      <div>
                          <div class="text-sm font-medium text-text-primary">${myVenue === 'home' ? f.home_team : f.away_team}</div>
                          <div class="text-sm text-text-secondary">${vsText}</div>
                      </div>
                      <div class="ml-2 px-2 py-1 ${myVenue === 'home' ? 'bg-primary-100 text-primary' : 'bg-secondary-100 text-secondary'} text-xs rounded-full">${myVenue.toUpperCase()}</div>
                  </div>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                  <div class="text-sm text-text-primary">${f.venue || '-'}</div>
                  <div class="text-sm text-text-secondary">${f.round || ''}</div>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                  <div class="text-sm text-text-primary">${f.referee_name || '-'}</div>
                  <div class="text-sm text-text-secondary">&nbsp;</div>
              </td>
              <td class="px-6 py-4 whitespace-nowrap">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClasses}">
                      ${isCompleted ? 'Completed' : 'Upcoming'}
                  </span>
              </td>
              <td class="px-6 py-4 whitespace-nowrap text-sm ${isCompleted ? (f.home_score > f.away_score && myVenue==='home' || f.away_score > f.home_score && myVenue==='away' ? 'text-success' : f.home_score === f.away_score ? 'text-warning' : 'text-error') : 'text-text-secondary'}">
                  ${isCompleted ? resultText : '-'}
              </td>
          `;
          fixturesTableBody.appendChild(tr);

          // Mobile card
          const card = document.createElement('div');
          card.className = 'p-4 fixture-card';
          card.dataset.status = isCompleted ? 'completed' : 'upcoming';
          card.dataset.venue = myVenue;
          card.innerHTML = `
              <div class="flex items-center justify-between mb-3">
                  <div class="flex items-center space-x-2">
                      <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClasses}">
                          ${isCompleted ? 'Completed' : 'Upcoming'}
                      </span>
                      <div class="px-2 py-1 ${myVenue === 'home' ? 'bg-primary-100 text-primary' : 'bg-secondary-100 text-secondary'} text-xs rounded-full">${myVenue.toUpperCase()}</div>
                  </div>
                  <div class="text-sm text-text-secondary">${dateStr}</div>
              </div>
              <div class="flex items-center justify-between mb-2">
                  <div class="flex items-center space-x-3">
                      <div class="w-8 h-8 ${myVenue === 'home' ? 'bg-primary-100' : 'bg-secondary-100'} rounded-full flex items-center justify-center">
                          <span class="text-xs font-medium ${myVenue === 'home' ? 'text-primary' : 'text-secondary'}">${initials}</span>
                      </div>
                      <div>
                          <div class="text-sm font-medium text-text-primary">${myVenue === 'home' ? f.home_team : f.away_team}</div>
                          <div class="text-xs text-text-secondary">${vsText}</div>
                      </div>
                  </div>
                  <div class="text-right">
                      <div class="text-sm font-medium text-text-primary">${timeStr}</div>
                      ${isCompleted ? `<div class="text-xs ${f.home_score === f.away_score ? 'text-warning' : ((f.home_score > f.away_score && myVenue==='home') || (f.away_score > f.home_score && myVenue==='away') ? 'text-success' : 'text-error')}">${resultText}</div>` : ''}
                  </div>
              </div>
              <div class="text-xs text-text-secondary">
                  <div>${f.venue || '-'} • ${f.round || ''}</div>
                  <div>Referee: ${f.referee_name || '-'}</div>
              </div>
          `;
          mobileContainer.appendChild(card);
      });

      // Refresh filter counts after render
      filterFixtures();
  }

  // Kick off data load after auth check
  loadDashboard();

  function capitalizeWords(str) {
      return str.replace(/\b\w/g, (l) => l.toUpperCase());
  }

   // Check authentication
   const userEmail = sessionStorage.getItem('userEmail');
   const userRole = sessionStorage.getItem('userRole');

   if (!userEmail || userRole !== 'team_manager') {
       window.location.href = 'login.html';
   }

  // Update user info in header and welcome text
  if (userEmail) {
      const fullName = sessionStorage.getItem('fullName') || userEmail.split('@')[0].replace('.', ' ');
      const initials = fullName.split(' ').map(n => n[0]?.toUpperCase()).join('').substring(0, 2) || 'TM';

      const initialsEl = document.getElementById('headerInitials');
      const nameEl = document.getElementById('headerName');
      const welcomeEl = document.getElementById('welcomeName');

      if (initialsEl) initialsEl.textContent = initials;
      if (nameEl) nameEl.textContent = capitalizeWords(fullName);
      if (welcomeEl) welcomeEl.textContent = fullName.split(' ')[0] ? capitalizeWords(fullName.split(' ')[0]) : 'Manager';
  }

   // Responsive table handling
   function handleResponsive() {
       const isMobile = window.innerWidth < 768;
       const table = fixturesTableBody.parentElement;
       
       if (isMobile) {
           table.style.display = 'none';
           mobileFixtures.style.display = 'block';
       } else {
           table.style.display = '';
           mobileFixtures.style.display = 'none';
       }
   }

   // Initial responsive check
   handleResponsive();

   // Listen for window resize
   window.addEventListener('resize', handleResponsive);

   // Simulate real-time updates
   setInterval(() => {
       const now = new Date();
       const timeElements = document.querySelectorAll('.text-xs.text-text-secondary');
       timeElements.forEach(el => {
           if (el.textContent.includes('Last updated:')) {
               el.innerHTML = `
                   <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                       <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                   </svg>
                   Last updated: ${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
               `;
           }
       });
   }, 60000); // Update every minute