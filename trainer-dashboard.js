// Global variables
let currentTrainer = null;
let students = {};
let workouts = {};
let exercises = {};
let loggedInUser = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    setupLoginEventListeners();
});

function setupLoginEventListeners() {
    // Login form handler
    document.getElementById('loginForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        Swal.fire({
            title: 'Autenticando...',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        // Check Firebase users
        database.ref('users').once('value', (snapshot) => {
            const users = snapshot.val();
            let authenticated = false;
            let userData = null;

            for (const key in users) {
                if (users[key].username === username && users[key].password === password) {
                    authenticated = true;
                    userData = users[key];
                    break;
                }
            }

            Swal.close();

            if (authenticated) {
                loggedInUser = { username, data: userData };
                currentTrainer = {
                    id: 'trainer_' + username,
                    name: username,
                    email: userData.email || 'trainer@fitpro.com'
                };
                
                document.getElementById('trainerName').textContent = username;
                
                Swal.fire({
                    title: 'Login bem-sucedido!',
                    text: `Bem-vindo, ${username}!`,
                    icon: 'success'
                }).then(() => {
                    document.getElementById('loginContainer').style.display = 'none';
                    document.getElementById('dashboardContainer').style.display = 'block';
                    initializeDashboard();
                });
            } else {
                Swal.fire({
                    title: 'Erro',
                    text: 'Usuário ou senha incorretos!',
                    icon: 'error'
                });
            }
        });
    });
}

function initializeDashboard() {
    setupEventListeners();
    loadDashboardData();
}

function setupEventListeners() {
    // Sidebar navigation
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            if (this.id === 'logoutBtn') {
                handleLogout();
                return;
            }
            const section = this.dataset.section;
            if (section) {
                showSection(section);
                document.querySelectorAll('.menu-item').forEach(mi => mi.classList.remove('active'));
                this.classList.add('active');
            }
        });
    });

    // Forms
    document.getElementById('workoutForm').addEventListener('submit', handleWorkoutSubmit);
    document.getElementById('studentForm').addEventListener('submit', handleStudentSubmit);
    document.getElementById('exerciseForm').addEventListener('submit', handleExerciseSubmit);

    // Buttons
    document.getElementById('addExerciseBtn').addEventListener('click', addExerciseToWorkout);
    document.getElementById('clearWorkoutForm').addEventListener('click', clearWorkoutForm);
    document.getElementById('refreshStudentWorkouts').addEventListener('click', loadStudentWorkouts);

    // Search and filters
    document.getElementById('exerciseSearch').addEventListener('input', filterExercises);
    document.getElementById('exerciseCategoryFilter').addEventListener('change', filterExercises);
    document.getElementById('studentFilter').addEventListener('change', filterStudentWorkouts);

    // Individual workout management
    document.getElementById('loadStudentExercises').addEventListener('click', loadStudentExercisesForManagement);
    document.getElementById('assignExerciseToStudent').addEventListener('click', assignExerciseToSelectedStudent);
}

function showSection(sectionId) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(sectionId).classList.add('active');

    switch(sectionId) {
        case 'dashboard':
            loadDashboardStats();
            break;
        case 'treinos-alunos':
            loadStudentWorkouts();
            break;
        case 'cadastrar-alunos':
            loadStudentsList();
            break;
        case 'gerenciar-exercicios':
            loadExerciseLibrary();
            break;
        case 'gerenciar-treinos-individuais':
            loadStudentsForManagement();
            loadExercisesForAssignment();
            break;
    }
}

function loadDashboardData() {
    loadDashboardStats();
    loadRecentStudents();
    loadRecentActivity();
    loadStudentFilter();
}

function loadDashboardStats() {
    database.ref('students').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        document.getElementById('totalStudents').textContent = Object.keys(studentsData).length;
    });

    database.ref('workouts').once('value', (snapshot) => {
        const workoutsData = snapshot.val() || {};
        document.getElementById('totalWorkouts').textContent = Object.keys(workoutsData).length;
    });

    database.ref('exercises').once('value', (snapshot) => {
        const exercisesData = snapshot.val() || {};
        document.getElementById('totalExercises').textContent = Object.keys(exercisesData).length;
    });

    database.ref('students').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        let activeCount = 0;
        Object.values(studentsData).forEach(student => {
            if (student.workouts) {
                activeCount += Object.keys(student.workouts).length;
            }
        });
        document.getElementById('activeWorkouts').textContent = activeCount;
    });
}

function loadRecentStudents() {
    const container = document.getElementById('recentStudents');
    database.ref('students').limitToLast(5).once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        if (Object.keys(studentsData).length === 0) {
            container.innerHTML = '<p class="text-muted">Nenhum aluno cadastrado ainda.</p>';
            return;
        }

        let html = '';
        Object.entries(studentsData).reverse().forEach(([id, student]) => {
            html += `
                <div class="d-flex align-items-center mb-2">
                    <div class="bg-primary rounded-circle d-flex align-items-center justify-content-center me-3" style="width: 40px; height: 40px;">
                        <i class="fas fa-user text-white"></i>
                    </div>
                    <div>
                        <div class="fw-bold">${student.name}</div>
                        <small class="text-muted">${student.email}</small>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    });
}

function loadRecentActivity() {
    const container = document.getElementById('recentActivity');
    container.innerHTML = `
        <div class="mb-2">
            <div class="d-flex justify-content-between">
                <span>Sistema iniciado</span>
                <small class="text-muted">Agora</small>
            </div>
        </div>
    `;
}

function handleWorkoutSubmit(e) {
    e.preventDefault();
    const workoutData = {
        name: document.getElementById('workoutName').value,
        category: document.getElementById('workoutCategory').value,
        description: document.getElementById('workoutDescription').value,
        duration: parseInt(document.getElementById('workoutDuration').value),
        exercises: getWorkoutExercises(),
        createdBy: currentTrainer.id,
        createdAt: new Date().toISOString(),
        isActive: true
    };

    if (workoutData.exercises.length === 0) {
        Swal.fire('Erro', 'Adicione pelo menos um exercício ao treino.', 'error');
        return;
    }
    saveWorkoutToFirebase(workoutData);
}

function saveWorkoutToFirebase(workoutData) {
    const workoutId = 'workout_' + Date.now();
    database.ref('workouts/' + workoutId).set(workoutData)
        .then(() => {
            Swal.fire('Sucesso', 'Treino salvo com sucesso!', 'success');
            clearWorkoutForm();
            loadDashboardStats();
        })
        .catch((error) => {
            console.error('Erro ao salvar treino:', error);
            Swal.fire('Erro', 'Erro ao salvar treino. Tente novamente.', 'error');
        });
}

function getWorkoutExercises() {
    const exercises = [];
    document.querySelectorAll('.workout-exercise').forEach(exerciseDiv => {
        const exerciseId = exerciseDiv.dataset.exerciseId;
        const sets = exerciseDiv.querySelector('.exercise-sets').value;
        const reps = exerciseDiv.querySelector('.exercise-reps').value;
        const weight = exerciseDiv.querySelector('.exercise-weight').value;
        const rest = exerciseDiv.querySelector('.exercise-rest').value;
        
        exercises.push({
            exerciseId: exerciseId,
            sets: parseInt(sets),
            reps: reps,
            weight: weight,
            rest: parseInt(rest),
            order: exercises.length + 1
        });
    });
    return exercises;
}

function addExerciseToWorkout() {
    database.ref('exercises').once('value', (snapshot) => {
        const exercisesData = snapshot.val() || {};
        if (Object.keys(exercisesData).length === 0) {
            Swal.fire('Aviso', 'Cadastre alguns exercícios primeiro na seção "Gerenciar Exercícios".', 'warning');
            return;
        }

        let exerciseOptions = '';
        Object.entries(exercisesData).forEach(([id, exercise]) => {
            exerciseOptions += `<option value="${id}">${exercise.name} (${exercise.category})</option>`;
        });

        Swal.fire({
            title: 'Adicionar Exercício',
            html: `
                <div class="mb-3">
                    <select class="form-control" id="selectExercise">
                        <option value="">Selecione um exercício</option>
                        ${exerciseOptions}
                    </select>
                </div>
                <div class="row">
                    <div class="col-6">
                        <input type="number" class="form-control" id="exerciseSets" value="3" min="1" placeholder="Séries">
                    </div>
                    <div class="col-6">
                        <input type="text" class="form-control" id="exerciseReps" value="12" placeholder="Repetições">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Adicionar',
            preConfirm: () => {
                const exerciseId = document.getElementById('selectExercise').value;
                const sets = document.getElementById('exerciseSets').value;
                const reps = document.getElementById('exerciseReps').value;
                if (!exerciseId) {
                    Swal.showValidationMessage('Selecione um exercício');
                    return false;
                }
                return { exerciseId, sets, reps };
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const { exerciseId, sets, reps } = result.value;
                const exercise = exercisesData[exerciseId];
                addExerciseToWorkoutList(exerciseId, exercise, sets, reps);
            }
        });
    });
}

function addExerciseToWorkoutList(exerciseId, exercise, sets, reps) {
    const exercisesList = document.getElementById('exercisesList');
    const exerciseDiv = document.createElement('div');
    exerciseDiv.className = 'workout-exercise exercise-card';
    exerciseDiv.dataset.exerciseId = exerciseId;
    
    exerciseDiv.innerHTML = `
        <div class="d-flex justify-content-between align-items-start">
            <div class="flex-grow-1">
                <h6>${exercise.name}</h6>
                <div class="row">
                    <div class="col-4">
                        <input type="number" class="form-control form-control-sm exercise-sets" value="${sets}" min="1">
                    </div>
                    <div class="col-4">
                        <input type="text" class="form-control form-control-sm exercise-reps" value="${reps}">
                    </div>
                    <div class="col-4">
                        <input type="text" class="form-control form-control-sm exercise-weight" placeholder="Peso">
                    </div>
                </div>
                <input type="number" class="form-control form-control-sm exercise-rest mt-2" value="60" placeholder="Descanso (seg)">
            </div>
            <button type="button" class="btn btn-outline-danger btn-sm ms-2" onclick="removeExerciseFromWorkout(this)">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `;
    exercisesList.appendChild(exerciseDiv);
}

function removeExerciseFromWorkout(button) {
    button.closest('.workout-exercise').remove();
}

function clearWorkoutForm() {
    document.getElementById('workoutForm').reset();
    document.getElementById('exercisesList').innerHTML = '';
}

function handleStudentSubmit(e) {
    e.preventDefault();
    const studentData = {
        name: document.getElementById('studentName').value,
        email: document.getElementById('studentEmail').value,
        age: parseInt(document.getElementById('studentAge').value),
        gender: document.getElementById('studentGender').value,
        height: parseInt(document.getElementById('studentHeight').value),
        weight: parseFloat(document.getElementById('studentWeight').value),
        goals: document.getElementById('studentGoals').value,
        observations: document.getElementById('studentObservations').value,
        trainerId: currentTrainer.id,
        createdAt: new Date().toISOString(),
        isActive: true
    };
    saveStudentToFirebase(studentData);
}

function saveStudentToFirebase(studentData) {
    const studentId = 'student_' + Date.now();
    database.ref('students/' + studentId).set(studentData)
        .then(() => {
            Swal.fire('Sucesso', 'Aluno cadastrado com sucesso!', 'success');
            document.getElementById('studentForm').reset();
            loadStudentsList();
            loadDashboardStats();
        })
        .catch((error) => {
            Swal.fire('Erro', 'Erro ao cadastrar aluno.', 'error');
        });
}

function loadStudentsList() {
    const container = document.getElementById('studentsList');
    container.innerHTML = '<div class="loading"><div class="spinner-border"></div></div>';
    
    database.ref('students').orderByChild('name').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        if (Object.keys(studentsData).length === 0) {
            container.innerHTML = '<p class="text-muted">Nenhum aluno cadastrado.</p>';
            return;
        }

        let html = '';
        Object.entries(studentsData).forEach(([id, student]) => {
            const bmi = (student.weight / Math.pow(student.height / 100, 2)).toFixed(1);
            html += `
                <div class="student-card">
                    <h6>${student.name}</h6>
                    <p class="text-muted">${student.email}</p>
                    <small>${student.age} anos • IMC: ${bmi}</small>
                    <div class="mt-2">
                        <button class="btn btn-sm btn-primary" onclick="assignWorkoutToStudent('${id}')">
                            Atribuir Treino
                        </button>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    });
}

function assignWorkoutToStudent(studentId) {
    database.ref('workouts').once('value', (snapshot) => {
        const workoutsData = snapshot.val() || {};
        if (Object.keys(workoutsData).length === 0) {
            Swal.fire('Aviso', 'Crie treinos primeiro.', 'warning');
            return;
        }

        let options = '';
        Object.entries(workoutsData).forEach(([id, workout]) => {
            options += `<option value="${id}">${workout.name}</option>`;
        });

        Swal.fire({
            title: 'Atribuir Treino',
            html: `<select class="form-control" id="selectWorkout">${options}</select>`,
            showCancelButton: true,
            preConfirm: () => document.getElementById('selectWorkout').value
        }).then((result) => {
            if (result.isConfirmed) {
                const workoutId = result.value;
                const workout = workoutsData[workoutId];
                database.ref(`students/${studentId}/workouts/${workoutId}`).set({
                    ...workout,
                    assignedAt: new Date().toISOString(),
                    status: 'active'
                }).then(() => {
                    Swal.fire('Sucesso', 'Treino atribuído!', 'success');
                });
            }
        });
    });
}

function handleExerciseSubmit(e) {
    e.preventDefault();
    const exerciseData = {
        name: document.getElementById('exerciseName').value,
        category: document.getElementById('exerciseCategory').value,
        description: document.getElementById('exerciseDescription').value,
        defaultSets: parseInt(document.getElementById('exerciseSets').value),
        defaultReps: document.getElementById('exerciseReps').value,
        equipment: document.getElementById('exerciseEquipment').value,
        createdAt: new Date().toISOString()
    };
    saveExerciseToFirebase(exerciseData);
}

function saveExerciseToFirebase(exerciseData) {
    const exerciseId = 'exercise_' + Date.now();
    database.ref('exercises/' + exerciseId).set(exerciseData)
        .then(() => {
            Swal.fire('Sucesso', 'Exercício adicionado!', 'success');
            document.getElementById('exerciseForm').reset();
            loadExerciseLibrary();
        });
}

function loadExerciseLibrary() {
    const container = document.getElementById('exerciseLibrary');
    database.ref('exercises').once('value', (snapshot) => {
        const exercisesData = snapshot.val() || {};
        exercises = exercisesData;
        
        if (Object.keys(exercisesData).length === 0) {
            container.innerHTML = '<p class="text-muted">Nenhum exercício cadastrado.</p>';
            return;
        }
        displayExercises(exercisesData);
    });
}

function displayExercises(exercisesData) {
    const container = document.getElementById('exerciseLibrary');
    let html = '';
    Object.entries(exercisesData).forEach(([id, exercise]) => {
        html += `
            <div class="exercise-card">
                <h6>${exercise.name}</h6>
                <span class="badge bg-primary">${exercise.category}</span>
                <p class="text-muted mt-2">${exercise.description}</p>
                <small>Padrão: ${exercise.defaultSets}x${exercise.defaultReps}</small>
            </div>
        `;
    });
    container.innerHTML = html;
}

function filterExercises() {
    const search = document.getElementById('exerciseSearch').value.toLowerCase();
    const category = document.getElementById('exerciseCategoryFilter').value;
    
    let filtered = {};
    Object.entries(exercises).forEach(([id, exercise]) => {
        const matchesSearch = exercise.name.toLowerCase().includes(search);
        const matchesCategory = !category || exercise.category === category;
        if (matchesSearch && matchesCategory) {
            filtered[id] = exercise;
        }
    });
    displayExercises(filtered);
}

function loadStudentWorkouts() {
    const container = document.getElementById('studentWorkoutsList');
    database.ref('students').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        let html = '';
        
        Object.entries(studentsData).forEach(([studentId, student]) => {
            if (student.workouts) {
                html += `<div class="student-card"><h6>${student.name}</h6>`;
                Object.entries(student.workouts).forEach(([workoutId, workout]) => {
                    html += `
                        <div class="workout-item">
                            <strong>${workout.name}</strong>
                            <span class="badge bg-success ms-2">${workout.status}</span>
                        </div>
                    `;
                });
                html += '</div>';
            }
        });
        
        container.innerHTML = html || '<p class="text-muted">Nenhum treino atribuído.</p>';
    });
}

function loadStudentFilter() {
    const select = document.getElementById('studentFilter');
    database.ref('students').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        let options = '<option value="">Todos os alunos</option>';
        Object.entries(studentsData).forEach(([id, student]) => {
            options += `<option value="${id}">${student.name}</option>`;
        });
        select.innerHTML = options;
    });
}

function filterStudentWorkouts() {
    loadStudentWorkouts();
}

function handleLogout() {
    Swal.fire({
        title: 'Sair',
        text: 'Deseja sair do sistema?',
        showCancelButton: true,
        confirmButtonText: 'Sim',
        cancelButtonText: 'Não'
    }).then((result) => {
        if (result.isConfirmed) {
            loggedInUser = null;
            currentTrainer = null;
            document.getElementById('loginContainer').style.display = 'block';
            document.getElementById('dashboardContainer').style.display = 'none';
            document.getElementById('loginForm').reset();
        }
    });
}

// Individual Workout Management Functions
function loadStudentsForManagement() {
    const select = document.getElementById('selectStudentForManagement');
    database.ref('students').once('value', (snapshot) => {
        const studentsData = snapshot.val() || {};
        let options = '<option value="">Selecione um aluno</option>';
        Object.entries(studentsData).forEach(([id, student]) => {
            options += `<option value="${id}">${student.name}</option>`;
        });
        select.innerHTML = options;
    });
}

function loadExercisesForAssignment() {
    const select = document.getElementById('exerciseToAssign');
    database.ref('exercises').once('value', (snapshot) => {
        const exercisesData = snapshot.val() || {};
        let options = '<option value="">Selecione um exercício</option>';
        Object.entries(exercisesData).forEach(([id, exercise]) => {
            options += `<option value="${id}">${exercise.name} (${exercise.category})</option>`;
        });
        select.innerHTML = options;
    });
}

function loadStudentExercisesForManagement() {
    const studentId = document.getElementById('selectStudentForManagement').value;
    if (!studentId) {
        Swal.fire('Aviso', 'Selecione um aluno primeiro.', 'warning');
        return;
    }

    document.getElementById('studentManagementContent').style.display = 'block';
    const container = document.getElementById('studentAssignedExercises');
    
    database.ref(`students/${studentId}/exercises`).once('value', (snapshot) => {
        const exercisesData = snapshot.val() || {};
        
        if (Object.keys(exercisesData).length === 0) {
            container.innerHTML = '<p class="text-muted">Nenhum exercício atribuído a este aluno.</p>';
            return;
        }

        let html = '';
        Object.entries(exercisesData).forEach(([exerciseId, exercise]) => {
            html += `
                <div class="student-exercise-card">
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h6>${exercise.name}</h6>
                            <span class="badge bg-primary mb-2">${exercise.category}</span>
                            <p class="text-muted mb-1">${exercise.description}</p>
                            <div class="row">
                                <div class="col-3">
                                    <small><strong>Séries:</strong> ${exercise.sets || exercise.defaultSets}</small>
                                </div>
                                <div class="col-3">
                                    <small><strong>Reps:</strong> ${exercise.reps || exercise.defaultReps}</small>
                                </div>
                                <div class="col-3">
                                    <small><strong>Peso:</strong> ${exercise.weight || 'Livre'}</small>
                                </div>
                                <div class="col-3">
                                    <small><strong>Descanso:</strong> ${exercise.rest || 60}s</small>
                                </div>
                            </div>
                        </div>
                        <button class="btn btn-outline-danger btn-sm" onclick="removeExerciseFromStudent('${studentId}', '${exerciseId}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    });
}

function assignExerciseToSelectedStudent() {
    const studentId = document.getElementById('selectStudentForManagement').value;
    const exerciseId = document.getElementById('exerciseToAssign').value;
    const sets = document.getElementById('assignSets').value;
    const reps = document.getElementById('assignReps').value;
    const weight = document.getElementById('assignWeight').value;
    const rest = document.getElementById('assignRest').value;

    if (!studentId) {
        Swal.fire('Erro', 'Selecione um aluno.', 'error');
        return;
    }

    if (!exerciseId) {
        Swal.fire('Erro', 'Selecione um exercício.', 'error');
        return;
    }

    // Get exercise data from general exercises node
    database.ref(`exercises/${exerciseId}`).once('value', (exerciseSnapshot) => {
        const exerciseData = exerciseSnapshot.val();
        if (!exerciseData) {
            Swal.fire('Erro', 'Exercício não encontrado.', 'error');
            return;
        }

        // Save exercise to student's individual node
        const studentExerciseData = {
            ...exerciseData,
            sets: parseInt(sets),
            reps: reps,
            weight: weight,
            rest: parseInt(rest),
            assignedAt: new Date().toISOString(),
            assignedBy: currentTrainer.id
        };

        database.ref(`students/${studentId}/exercises/${exerciseId}`).set(studentExerciseData)
            .then(() => {
                Swal.fire('Sucesso', 'Exercício atribuído ao aluno com sucesso!', 'success');
                // Clear form
                document.getElementById('exerciseToAssign').value = '';
                document.getElementById('assignSets').value = '3';
                document.getElementById('assignReps').value = '12';
                document.getElementById('assignWeight').value = '';
                document.getElementById('assignRest').value = '60';
                // Reload student exercises
                loadStudentExercisesForManagement();
            })
            .catch((error) => {
                console.error('Erro ao atribuir exercício:', error);
                Swal.fire('Erro', 'Erro ao atribuir exercício. Tente novamente.', 'error');
            });
    });
}

function removeExerciseFromStudent(studentId, exerciseId) {
    Swal.fire({
        title: 'Confirmar Remoção',
        text: 'Deseja remover este exercício do aluno?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sim, remover',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            database.ref(`students/${studentId}/exercises/${exerciseId}`).remove()
                .then(() => {
                    Swal.fire('Sucesso', 'Exercício removido do aluno!', 'success');
                    loadStudentExercisesForManagement();
                })
                .catch((error) => {
                    console.error('Erro ao remover exercício:', error);
                    Swal.fire('Erro', 'Erro ao remover exercício.', 'error');
                });
        }
    });
}
