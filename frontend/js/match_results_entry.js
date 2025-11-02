        // Data storage
        let matchData = {
            goals: [],
            cards: [],
            substitutions: [],
            homeScore: 0,
            awayScore: 0
        };

        let currentCardType = 'yellow';
        let matchTeams = { home: '', away: '' };

        // Match data
        const matches = {
            'eagles-vs-thunder': {
                home: 'Eagles FC',
                away: 'Thunder FC',
                venue: 'City Stadium',
                date: 'September 22, 2025',
                time: '3:00 PM'
            },
            'lions-vs-wolves': {
                home: 'Lions United',
                away: 'Wolves FC',
                venue: 'Sports Complex',
                date: 'September 22, 2025',
                time: '5:00 PM'
            },
            'rangers-vs-united': {
                home: 'Rangers FC',
                away: 'United FC',
                venue: 'Memorial Field',
                date: 'September 23, 2025',
                time: '2:00 PM'
            },
            'city-vs-athletic': {
                home: 'City FC',
                away: 'Athletic FC',
                venue: 'Community Ground',
                date: 'September 23, 2025',
                time: '4:00 PM'
            }
        };

        // Event Listeners
        document.getElementById('matchSelect').addEventListener('change', function() {
            const selectedMatch = this.value;
            if (selectedMatch) {
                loadMatchDetails(selectedMatch);
                document.getElementById('matchDetailsForm').style.display = 'block';
            } else {
                document.getElementById('matchDetailsForm').style.display = 'none';
            }
        });

        document.getElementById('backBtn').addEventListener('click', () => {
            window.history.back();
        });

        // Score input listeners
        document.getElementById('homeScore').addEventListener('input', updateScores);
        document.getElementById('awayScore').addEventListener('input', updateScores);

        // Goal modal controls
        document.getElementById('addGoalBtn').addEventListener('click', () => openGoalModal());
        document.getElementById('closeGoalModal').addEventListener('click', () => closeModal('goalModal'));
        document.getElementById('cancelGoal').addEventListener('click', () => closeModal('goalModal'));
        document.getElementById('saveGoal').addEventListener('click', saveGoal);

        // Card modal controls
        document.getElementById('addYellowCardBtn').addEventListener('click', () => openCardModal('yellow'));
        document.getElementById('addRedCardBtn').addEventListener('click', () => openCardModal('red'));
        document.getElementById('closeCardModal').addEventListener('click', () => closeModal('cardModal'));
        document.getElementById('cancelCard').addEventListener('click', () => closeModal('cardModal'));
        document.getElementById('saveCard').addEventListener('click', saveCard);

        // Substitution modal controls
        document.getElementById('addSubstitutionBtn').addEventListener('click', () => openSubstitutionModal());
        document.getElementById('closeSubstitutionModal').addEventListener('click', () => closeModal('substitutionModal'));
        document.getElementById('cancelSubstitution').addEventListener('click', () => closeModal('substitutionModal'));
        document.getElementById('saveSubstitution').addEventListener('click', saveSubstitution);

        // Submit controls
        document.getElementById('saveDraftBtn').addEventListener('click', saveDraft);
        document.getElementById('submitResultsBtn').addEventListener('click', submitResults);

        // Functions
        function loadMatchDetails(matchKey) {
            const match = matches[matchKey];
            if (!match) return;

            matchTeams.home = match.home;
            matchTeams.away = match.away;

            document.getElementById('matchTitle').textContent = `${match.home} vs ${match.away}`;
            document.getElementById('matchInfo').textContent = `${match.venue} • ${match.date} • ${match.time}`;
            document.getElementById('homeTeam').textContent = match.home;
            document.getElementById('awayTeam').textContent = match.away;

            // Update modal team options
            updateModalTeamOptions();

            // Reset form
            resetForm();
        }

        function updateModalTeamOptions() {
            const selects = ['goalTeam', 'cardTeam', 'subTeam'];
            selects.forEach(selectId => {
                const select = document.getElementById(selectId);
                select.innerHTML = `
                    <option value="home">${matchTeams.home}</option>
                    <option value="away">${matchTeams.away}</option>
                `;
            });
        }

        function resetForm() {
            matchData = {
                goals: [],
                cards: [],
                substitutions: [],
                homeScore: 0,
                awayScore: 0
            };
            
            document.getElementById('homeScore').value = '0';
            document.getElementById('awayScore').value = '0';
            document.getElementById('matchNotes').value = '';
            
            renderGoals();
            renderCards();
            renderSubstitutions();
        }

        function updateScores() {
            matchData.homeScore = parseInt(document.getElementById('homeScore').value) || 0;
            matchData.awayScore = parseInt(document.getElementById('awayScore').value) || 0;
        }

        function openGoalModal() {
            document.getElementById('goalPlayer').value = '';
            document.getElementById('goalMinute').value = '';
            document.getElementById('goalType').value = 'goal';
            document.getElementById('goalModal').classList.remove('hidden');
        }

        function openCardModal(type) {
            currentCardType = type;
            document.getElementById('cardModalTitle').textContent = `Add ${type === 'yellow' ? 'Yellow' : 'Red'} Card`;
            document.getElementById('cardPlayer').value = '';
            document.getElementById('cardMinute').value = '';
            document.getElementById('cardReason').value = '';
            document.getElementById('cardModal').classList.remove('hidden');
        }

        function openSubstitutionModal() {
            document.getElementById('subPlayerOut').value = '';
            document.getElementById('subPlayerIn').value = '';
            document.getElementById('subMinute').value = '';
            document.getElementById('substitutionModal').classList.remove('hidden');
        }

        function closeModal(modalId) {
            document.getElementById(modalId).classList.add('hidden');
        }

        function saveGoal() {
            const team = document.getElementById('goalTeam').value;
            const player = document.getElementById('goalPlayer').value.trim();
            const minute = document.getElementById('goalMinute').value;
            const type = document.getElementById('goalType').value;

            if (!player || !minute) {
                alert('Please fill in all required fields');
                return;
            }

            const goal = {
                id: Date.now(),
                team: team,
                teamName: team === 'home' ? matchTeams.home : matchTeams.away,
                player: player,
                minute: parseInt(minute),
                type: type
            };

            matchData.goals.push(goal);
            renderGoals();
            closeModal('goalModal');
        }

        function saveCard() {
            const team = document.getElementById('cardTeam').value;
            const player = document.getElementById('cardPlayer').value.trim();
            const minute = document.getElementById('cardMinute').value;
            const reason = document.getElementById('cardReason').value.trim();

            if (!player || !minute) {
                alert('Please fill in all required fields');
                return;
            }

            const card = {
                id: Date.now(),
                team: team,
                teamName: team === 'home' ? matchTeams.home : matchTeams.away,
                player: player,
                minute: parseInt(minute),
                type: currentCardType,
                reason: reason
            };

            matchData.cards.push(card);
            renderCards();
            closeModal('cardModal');
        }

        function saveSubstitution() {
            const team = document.getElementById('subTeam').value;
            const playerOut = document.getElementById('subPlayerOut').value.trim();
            const playerIn = document.getElementById('subPlayerIn').value.trim();
            const minute = document.getElementById('subMinute').value;

            if (!playerOut || !playerIn || !minute) {
                alert('Please fill in all required fields');
                return;
            }

            const substitution = {
                id: Date.now(),
                team: team,
                teamName: team === 'home' ? matchTeams.home : matchTeams.away,
                playerOut: playerOut,
                playerIn: playerIn,
                minute: parseInt(minute)
            };

            matchData.substitutions.push(substitution);
            renderSubstitutions();
            closeModal('substitutionModal');
        }

        function renderGoals() {
            const container = document.getElementById('goalsContainer');
            if (matchData.goals.length === 0) {
                container.innerHTML = '<p class="text-text-secondary text-sm">No goals recorded yet</p>';
                return;
            }

            container.innerHTML = matchData.goals.map(goal => `
                <div class="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                    <div class="flex items-center space-x-3">
                        <div class="w-8 h-8 bg-success rounded-full flex items-center justify-center">
                            <svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                            </svg>
                        </div>
                        <div>
                            <p class="font-medium text-text-primary">${goal.player}</p>
                            <p class="text-sm text-text-secondary">${goal.teamName} • ${goal.minute}' • ${goal.type}</p>
                        </div>
                    </div>
                    <button onclick="removeGoal(${goal.id})" class="text-error hover:text-error-600">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                    </button>
                </div>
            `).join('');
        }

        function renderCards() {
            const container = document.getElementById('cardsContainer');
            if (matchData.cards.length === 0) {
                container.innerHTML = '<p class="text-text-secondary text-sm">No cards recorded yet</p>';
                return;
            }

            container.innerHTML = matchData.cards.map(card => `
                <div class="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                    <div class="flex items-center space-x-3">
                        <div class="w-3 h-4 ${card.type === 'yellow' ? 'bg-warning' : 'bg-error'} rounded-sm"></div>
                        <div>
                            <p class="font-medium text-text-primary">${card.player}</p>
                            <p class="text-sm text-text-secondary">${card.teamName} • ${card.minute}' • ${card.reason || 'No reason specified'}</p>
                        </div>
                    </div>
                    <button onclick="removeCard(${card.id})" class="text-error hover:text-error-600">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                    </button>
                </div>
            `).join('');
        }

        function renderSubstitutions() {
            const container = document.getElementById('substitutionsContainer');
            if (matchData.substitutions.length === 0) {
                container.innerHTML = '<p class="text-text-secondary text-sm">No substitutions recorded yet</p>';
                return;
            }

            container.innerHTML = matchData.substitutions.map(sub => `
                <div class="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                    <div class="flex items-center space-x-3">
                        <div class="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
                            <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/>
                            </svg>
                        </div>
                        <div>
                            <p class="font-medium text-text-primary">${sub.playerOut} → ${sub.playerIn}</p>
                            <p class="text-sm text-text-secondary">${sub.teamName} • ${sub.minute}'</p>
                        </div>
                    </div>
                    <button onclick="removeSubstitution(${sub.id})" class="text-error hover:text-error-600">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                    </button>
                </div>
            `).join('');
        }

        function removeGoal(id) {
            matchData.goals = matchData.goals.filter(goal => goal.id !== id);
            renderGoals();
        }

        function removeCard(id) {
            matchData.cards = matchData.cards.filter(card => card.id !== id);
            renderCards();
        }

        function removeSubstitution(id) {
            matchData.substitutions = matchData.substitutions.filter(sub => sub.id !== id);
            renderSubstitutions();
        }

        function saveDraft() {
            updateScores();
            const draftData = {
                ...matchData,
                matchNotes: document.getElementById('matchNotes').value,
                matchDuration: document.getElementById('matchDuration').value,
                injuryTime: document.getElementById('injuryTime').value
            };
            
            // In a real app, this would save to the server
            localStorage.setItem('matchDraft', JSON.stringify(draftData));
            
            showNotification('Draft saved successfully', 'success');
        }

        function submitResults() {
            updateScores();
            
            // Validation
            if (!document.getElementById('matchSelect').value) {
                showNotification('Please select a match first', 'error');
                return;
            }
            
            const finalData = {
                ...matchData,
                matchNotes: document.getElementById('matchNotes').value,
                matchDuration: document.getElementById('matchDuration').value,
                injuryTime: document.getElementById('injuryTime').value,
                submittedAt: new Date().toISOString()
            };
            
            // Show confirmation dialog
            if (confirm(`Submit final results: ${matchTeams.home} ${matchData.homeScore}-${matchData.awayScore} ${matchTeams.away}?\n\nThis will update the live standings and cannot be undone.`)) {
                // Simulate submission
                setTimeout(() => {
                    showNotification('Match results submitted successfully!', 'success');
                    
                    // Clear draft
                    localStorage.removeItem('matchDraft');
                    
                    // In a real app, redirect or reset form
                    setTimeout(() => {
                        if (confirm('Results submitted! Would you like to enter another match?')) {
                            window.location.reload();
                        }
                    }, 2000);
                }, 1000);
            }
        }

        function showNotification(message, type = 'info') {
            const notification = document.createElement('div');
            notification.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${
                type === 'success' ? 'bg-success text-white' :
                type === 'error' ? 'bg-error text-white' :
                type === 'warning' ? 'bg-warning text-white' :
                'bg-primary text-white'
            }`;
            notification.textContent = message;
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                notification.remove();
            }, 5000);
        }

        // Load draft on page load
        document.addEventListener('DOMContentLoaded', () => {
            const savedDraft = localStorage.getItem('matchDraft');
            if (savedDraft) {
                try {
                    const draftData = JSON.parse(savedDraft);
                    if (confirm('Found a saved draft. Would you like to load it?')) {
                        matchData = draftData;
                        document.getElementById('homeScore').value = draftData.homeScore || 0;
                        document.getElementById('awayScore').value = draftData.awayScore || 0;
                        document.getElementById('matchNotes').value = draftData.matchNotes || '';
                        document.getElementById('matchDuration').value = draftData.matchDuration || 90;
                        document.getElementById('injuryTime').value = draftData.injuryTime || 3;
                        
                        renderGoals();
                        renderCards();
                        renderSubstitutions();
                    }
                } catch (e) {
                    console.error('Error loading draft:', e);
                }
            }
        });

        // Auto-save draft periodically
        setInterval(() => {
            if (document.getElementById('matchSelect').value) {
                saveDraft();
            }
        }, 60000); // Auto-save every minute