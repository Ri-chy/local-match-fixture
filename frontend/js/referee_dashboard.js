	// Check authentication
	if (!sessionStorage.getItem('userEmail') || sessionStorage.getItem('userRole') !== 'referee') {
		window.location.href = 'login.html';
	}

	const API_BASE = 'http://localhost:3000/api';

	let assignments = [];
	let currentMatchId = null;

	function formatDateTime(isoString) {
		const d = new Date(isoString);
		const date = d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
		const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
		return { date, time };
	}

	function computeStatus(item) {
		if (item.status === 'completed' || (Number.isFinite(item.home_score) && Number.isFinite(item.away_score))) return 'completed';
		const when = new Date(item.scheduled_at).getTime();
		return when > Date.now() ? 'upcoming' : 'pending';
	}

	function renderAssignments(list) {
		const tbody = document.getElementById('matchesTableBody');
		const mobile = document.getElementById('mobileMatchCards');
		tbody.innerHTML = '';
		mobile.innerHTML = '';

		list.forEach(item => {
			const status = computeStatus(item);
			const { date, time } = formatDateTime(item.scheduled_at);
			const statusClass = status === 'completed' ? 'bg-success-100 text-success-800' : status === 'upcoming' ? 'bg-warning-100 text-warning-800' : 'bg-error-100 text-error-800';
			const statusLabel = status === 'pending' ? 'Pending Results' : (status.charAt(0).toUpperCase() + status.slice(1));

			// Desktop row
			const tr = document.createElement('tr');
			tr.className = 'hover:bg-primary-50 transition-standard';
			tr.innerHTML = `
				<td class="px-6 py-4">
					<div class="flex items-center">
						<img src="https://images.unsplash.com/photo-1584824486509-112e4181ff6b?q=80&w=400&auto=format" alt="Football" class="w-8 h-8 rounded-full object-cover mr-3" loading="lazy" />
						<div>
							<p class="text-sm font-medium text-text-primary">${item.home_team} vs ${item.away_team}</p>
							<p class="text-xs text-text-secondary">${item.round || ''}</p>
						</div>
					</div>
				</td>
				<td class="px-6 py-4">
					<div class="text-sm text-text-primary">${date}</div>
					<div class="text-xs text-text-secondary">${time}</div>
				</td>
				<td class="px-6 py-4">
					<div class="text-sm text-text-primary">${item.venue || '-'}</div>
				</td>
				<td class="px-6 py-4">
					<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}">${statusLabel}</span>
				</td>
				<td class="px-6 py-4">
					<div class="flex items-center space-x-2">
						${status === 'pending' ? `<button onclick="enterResults(${item.id})" class="text-primary hover:text-primary-600 text-sm font-medium transition-standard">Enter Results</button>` : `<button onclick="viewMatchDetails(${item.id})" class="text-primary hover:text-primary-600 text-sm font-medium transition-standard">${status === 'completed' ? 'View Results' : 'View Details'}</button>`}
					</div>
				</td>`;
			tbody.appendChild(tr);

			// Mobile card
			const card = document.createElement('div');
			card.className = 'p-4 match-card';
			card.dataset.status = status === 'pending' ? 'pending' : status;
			card.innerHTML = `
				<div class="flex items-start justify-between mb-3">
					<div class="flex items-center">
						<img src="https://images.unsplash.com/photo-1584824486509-112e4181ff6b?q=80&w=400&auto=format" alt="Football" class="w-10 h-10 rounded-full object-cover mr-3" loading="lazy" />
						<div>
							<p class="font-medium text-text-primary">${item.home_team} vs ${item.away_team}</p>
							<p class="text-xs text-text-secondary">${item.round || ''}</p>
						</div>
					</div>
					<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}">${statusLabel}</span>
				</div>
				<div class="grid grid-cols-2 gap-4 mb-3">
					<div>
						<p class="text-xs text-text-secondary">Date & Time</p>
						<p class="text-sm font-medium text-text-primary">${date} - ${time}</p>
					</div>
					<div>
						<p class="text-xs text-text-secondary">Venue</p>
						<p class="text-sm font-medium text-text-primary">${item.venue || '-'}</p>
					</div>
				</div>
				${status === 'pending'
					? `<button onclick="enterResults(${item.id})" class="w-full bg-primary hover:bg-primary-600 text-white font-medium py-2 px-4 rounded-lg transition-standard">Enter Results</button>`
					: `<button onclick="viewMatchDetails(${item.id})" class="w-full bg-primary-50 hover:bg-primary-100 text-primary font-medium py-2 px-4 rounded-lg transition-standard">${status === 'completed' ? 'View Results' : 'View Details'}</button>`}
			`;
			mobile.appendChild(card);
		});
	}

	function updateSummaryStatsFrom(assignmentsList) {
		const total = assignmentsList.length;
		const completed = assignmentsList.filter(a => computeStatus(a) === 'completed').length;
		const upcoming = assignmentsList.filter(a => computeStatus(a) === 'upcoming').length;
		const totalEl = document.getElementById('totalAssignments');
		const completedEl = document.getElementById('completedCount');
		const upcomingEl = document.getElementById('upcomingCount');
		if (totalEl) totalEl.textContent = total;
		if (completedEl) completedEl.textContent = completed;
		if (upcomingEl) upcomingEl.textContent = upcoming;
	}

	function applyFilter() {
		const filter = document.getElementById('statusFilter').value;
		if (filter === 'all') {
			renderAssignments(assignments);
		} else {
			renderAssignments(assignments.filter(a => {
				const s = computeStatus(a);
				return filter === 'pending' ? s === 'pending' : s === filter;
			}));
		}
	}

	function filterMatches() {
		applyFilter();
	}

	function fetchAssignments() {
		const token = sessionStorage.getItem('authToken');
		return fetch(`${API_BASE}/referee/my-assignments`, {
			headers: { 'Authorization': `Bearer ${token}` }
		})
		.then(async (res) => {
			const data = await res.json().catch(() => ([]));
			if (!res.ok) throw new Error(data.error || 'Failed to load assignments');
			return data;
		})
		.then((data) => {
			assignments = data;
			applyFilter();
			updateSummaryStatsFrom(assignments);
		})
		.catch((err) => {
			showNotification(err.message || 'Failed to load assignments', 'error');
		});
	}

	function refreshAssignments() {
		fetchAssignments().then(() => {
			showNotification('Assignments refreshed successfully', 'success');
		});
	}

	function updateAvailability() {
		const fromDate = document.getElementById('availableFrom').value;
		const untilDate = document.getElementById('availableUntil').value;
		if (!fromDate || !untilDate) {
			showNotification('Please select both dates', 'error');
			return;
		}
		if (new Date(fromDate) >= new Date(untilDate)) {
			showNotification('End date must be after start date', 'error');
			return;
		}
		const token = sessionStorage.getItem('authToken');
		fetch(`${API_BASE}/referee/availability`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
			body: JSON.stringify({ availableFrom: fromDate, availableUntil: untilDate })
		})
		.then(async (res) => {
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.error || 'Failed to update availability');
		})
		.then(() => {
			showNotification('Availability updated successfully', 'success');
			if (Math.random() > 0.7) {
				document.getElementById('conflictNotification').classList.remove('hidden');
				setTimeout(() => {
					document.getElementById('conflictNotification').classList.add('hidden');
				}, 5000);
			}
		})
		.catch((err) => showNotification(err.message || 'Failed to update availability', 'error'));
	}

	function viewMatchDetails(fixtureId) {
		const m = assignments.find(x => x.id === Number(fixtureId));
		if (!m) return;
		const { date, time } = formatDateTime(m.scheduled_at);
		const status = computeStatus(m);
		const score = Number.isFinite(m.home_score) && Number.isFinite(m.away_score) ? `\nScore: ${m.home_score} - ${m.away_score}` : '';
		alert(`Match Details\n${m.home_team} vs ${m.away_team}\nDate: ${date} at ${time}\nVenue: ${m.venue || '-'}\nStatus: ${status.charAt(0).toUpperCase() + status.slice(1)}${score}`);
	}

	function enterResults(fixtureId) {
		currentMatchId = Number(fixtureId);
		const m = assignments.find(x => x.id === currentMatchId);
		if (!m) return;
		const { date, time } = formatDateTime(m.scheduled_at);
		document.getElementById('matchInfo').innerHTML = `
			<p class="font-medium text-text-primary">${m.home_team} vs ${m.away_team}</p>
			<p class="text-sm text-text-secondary">${date} - ${time}</p>
		`;
		document.getElementById('homeScore').value = '';
		document.getElementById('awayScore').value = '';
		document.getElementById('matchNotes').value = '';
		document.getElementById('resultsModal').classList.remove('hidden');
	}

	function closeResultsModal() {
		document.getElementById('resultsModal').classList.add('hidden');
		currentMatchId = null;
	}

	document.getElementById('resultsForm').addEventListener('submit', function(e) {
		e.preventDefault();
		const homeScore = parseInt(document.getElementById('homeScore').value);
		const awayScore = parseInt(document.getElementById('awayScore').value);
		const notes = document.getElementById('matchNotes').value;
		if (isNaN(homeScore) || isNaN(awayScore)) {
			showNotification('Please enter valid scores', 'error');
			return;
		}
		const token = sessionStorage.getItem('authToken');
		fetch(`${API_BASE}/referee/fixtures/${currentMatchId}/results`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
			body: JSON.stringify({ homeScore, awayScore, notes })
		})
		.then(async (res) => {
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.error || 'Failed to submit results');
		})
		.then(() => {
			showNotification('Match results submitted successfully', 'success');
			closeResultsModal();
			return fetchAssignments();
		})
		.catch((err) => showNotification(err.message || 'Failed to submit results', 'error'));
	});

	// Logout function
	function logout() {
		if (confirm('Are you sure you want to logout?')) {
			sessionStorage.clear();
			window.location.href = 'login.html';
		}
	}

	// Notification system
	function showNotification(message, type = 'info') {
		const notification = document.createElement('div');
		notification.className = `fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg transition-all duration-300 transform translate-x-full`;
		const bgColor = type === 'success' ? 'bg-success-100 border-success-200 text-success-800' :
					   type === 'error' ? 'bg-error-100 border-error-200 text-error-800' :
					   'bg-primary-100 border-primary-200 text-primary-800';
		notification.className += ` ${bgColor} border`;
		notification.innerHTML = `
			<div class="flex items-center">
				<svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
					${type === 'success' ? '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>' :
					  type === 'error' ? '<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>' :
					  '<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd"/>'}
				</svg>
				<span class="text-sm font-medium">${message}</span>
			</div>
		`;
		document.body.appendChild(notification);
		setTimeout(() => { notification.classList.remove('translate-x-full'); }, 100);
		setTimeout(() => {
			notification.classList.add('translate-x-full');
			setTimeout(() => { document.body.removeChild(notification); }, 300);
		}, 3000);
	}

	// Close modal when clicking outside
	document.getElementById('resultsModal').addEventListener('click', function(e) {
		if (e.target === this) {
			closeResultsModal();
		}
	});

	// Initialize page
	document.addEventListener('DOMContentLoaded', function() {
		// Set current date as default for availability
		const today = new Date().toISOString().split('T')[0];
		document.getElementById('availableFrom').value = today;
		const endDate = new Date();
		endDate.setMonth(endDate.getMonth() + 3);
		document.getElementById('availableUntil').value = endDate.toISOString().split('T')[0];

		// Populate header user info
		const fullName = sessionStorage.getItem('fullName') || sessionStorage.getItem('userEmail') || '';
		const role = sessionStorage.getItem('userRole') || '';
		const nameEl = document.getElementById('headerUserName');
		const roleEl = document.getElementById('headerUserRole');
		if (nameEl) nameEl.textContent = fullName;
		if (roleEl) roleEl.textContent = role === 'referee' ? 'Licensed Referee' : role;
		fetchAssignments();
	});