'use strict';

const form = document.querySelector('.form');
const containerWorkouts = document.querySelector('.workouts');

const inputType = document.querySelector('.form__input--type');
const inputDistance = document.querySelector('.form__input--distance');
const inputDuration = document.querySelector('.form__input--duration');
const inputCadence = document.querySelector('.form__input--cadence');
const inputElevation = document.querySelector('.form__input--elevation');

const buttonDeleteall = document.querySelector('.btn-delete-all');

class WorkOut {
  date = new Date();
  id = (Date.now() + '').slice(-10);

  constructor(coords, distance, duration) {
    this.coords = coords;
    this.distance = distance;
    this.duration = duration;
  }

  _setDescription() {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    this.description = `${
      this.type[0].toUpperCase() + this.type.slice(1)
    } on ${months[this.date.getMonth()]} ${this.date.getDate()}`;
  }
}

class Running extends WorkOut {
  type = 'running';

  constructor(coords, distance, duration, cadence) {
    super(coords, distance, duration);

    this.cadence = cadence;

    this.calcPace();
    this._setDescription();
  }

  calcPace() {
    this.pace = this.duration / this.distance;
    return this.pace;
  }
}

class Cycling extends WorkOut {
  type = 'cycling';

  constructor(coords, distance, duration, elevationGain) {
    super(coords, distance, duration);

    this.elevation = elevationGain;

    this.calcSpeed();
    this._setDescription();
  }

  calcSpeed() {
    this.speed = this.distance / (this.duration / 60);
    return this.speed;
  }
}

//// APPLICATION ARCHITECTURE

class App {
  #map;
  #mapZoomLevel = 13;
  #mapEvent;
  #workouts = [];
  #workoutMarkers = new Map();
  #editingWorkout = null;

  constructor() {
    this._getPosition();
    this._getLocalStorage();
    this._updateDeleteAllButton();

    form.addEventListener('submit', this._newWorkout.bind(this));

    inputType.addEventListener('change', () => {
      this._toggleElevationField(inputType.value);
    });

    containerWorkouts.addEventListener('click', this._moveToPopup.bind(this));

    containerWorkouts.addEventListener('click', this._deleteWorkout.bind(this));

    containerWorkouts.addEventListener('click', this._editWorkout.bind(this));

    buttonDeleteall.addEventListener('click', this.reset.bind(this));
  }

  _getPosition() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        this._loadMap.bind(this),
        function () {
          alert('Could not get your position');
        },
      );
    }
  }

  _loadMap(position) {
    const { latitude } = position.coords;
    const { longitude } = position.coords;

    const coords = [latitude, longitude];

    this.#map = L.map('map').setView(coords, this.#mapZoomLevel);

    L.tileLayer('https://{s}.tile.openstreetmap.fr/hot//{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.#map);

    this.#map.on('click', this._showForm.bind(this));

    this.#workouts.forEach(work => {
      this._renderWorkoutMarker(work);
    });
  }

  _showForm(mapE) {
    this.#mapEvent = mapE;

    form.classList.remove('hidden');

    inputDistance.focus();
  }

  _hideForm() {
    inputCadence.value =
      inputDistance.value =
      inputElevation.value =
      inputDuration.value =
        '';

    form.style.display = 'none';

    form.classList.add('hidden');

    setTimeout(() => (form.style.display = 'grid'), 1000);
  }

  _toggleElevationField(type) {
    const isRunning = type === 'running';

    inputElevation
      .closest('.form__row')
      .classList.toggle('form__row--hidden', isRunning);

    inputCadence
      .closest('.form__row')
      .classList.toggle('form__row--hidden', !isRunning);
  }

  _newWorkout(e) {
    e.preventDefault();

    const validInputs = (...inputs) =>
      inputs.every(inp => Number.isFinite(inp));

    const allPositive = (...inputs) => inputs.every(inp => inp > 0);

    const type = inputType.value;
    const distance = +inputDistance.value;
    const duration = +inputDuration.value;

    // =========================
    // EDIT EXISTING WORKOUT
    // =========================

    if (this.#editingWorkout) {
      if (type === 'running') {
        const cadence = +inputCadence.value;

        if (
          !validInputs(distance, duration, cadence) ||
          !allPositive(distance, duration, cadence)
        ) {
          return alert('Inputs have to be positive numbers');
        }

        this.#editingWorkout.distance = distance;
        this.#editingWorkout.duration = duration;
        this.#editingWorkout.cadence = cadence;

        this.#editingWorkout.calcPace();
      } else {
        const elevation = +inputElevation.value;

        if (
          !validInputs(distance, duration, elevation) ||
          !allPositive(distance, duration, elevation)
        ) {
          return alert('Inputs have to be positive numbers');
        }

        this.#editingWorkout.distance = distance;
        this.#editingWorkout.duration = duration;
        this.#editingWorkout.elevation = elevation;

        this.#editingWorkout.calcSpeed();
      }

      this.#editingWorkout._setDescription();

      // Remove old workout from DOM
      const workoutEl = document.querySelector(
        `.workout[data-id="${this.#editingWorkout.id}"]`,
      );

      if (workoutEl) workoutEl.remove();

      // Render updated workout
      this._renderWorkout(this.#editingWorkout);

      // Update marker
      const marker = this.#workoutMarkers.get(this.#editingWorkout.id);

      if (marker) {
        marker.setPopupContent(
          `${
            this.#editingWorkout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'
          } ${this.#editingWorkout.description}`,
        );
      }

      this.#editingWorkout = null;

      this._hideForm();

      this._setLocalStorage();

      return;
    }

    // =========================
    // CREATE NEW WORKOUT
    // =========================

    const { lat, lng } = this.#mapEvent.latlng;

    let workout;

    if (type === 'running') {
      const cadence = +inputCadence.value;

      if (
        !validInputs(distance, duration, cadence) ||
        !allPositive(distance, duration, cadence)
      ) {
        return alert('Inputs have to be positive numbers');
      }

      workout = new Running([lat, lng], distance, duration, cadence);

      this.#workouts.push(workout);
    }

    if (type === 'cycling') {
      const elevation = +inputElevation.value;

      if (
        !validInputs(distance, duration, elevation) ||
        !allPositive(distance, duration, elevation)
      ) {
        return alert('Inputs have to be positive numbers');
      }

      workout = new Cycling([lat, lng], distance, duration, elevation);

      this.#workouts.push(workout);
    }

    this._updateDeleteAllButton();

    this._renderWorkoutMarker(workout);

    this._renderWorkout(workout);

    this._hideForm();

    this._setLocalStorage();
  }

  // =========================
  // DISPLAY MARKER
  // =========================

  _renderWorkoutMarker(workout) {
    const marker = L.marker(workout.coords)
      .addTo(this.#map)
      .bindPopup(
        L.popup({
          maxWidth: 250,
          minWidth: 100,
          autoClose: false,
          closeOnClick: false,
          className: `${workout.type}-popup`,
        }),
      )
      .setPopupContent(
        `${workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'} ${workout.description}`,
      )
      .openPopup();

    this.#workoutMarkers.set(workout.id, marker);
  }

  // =========================
  // DISPLAY WORKOUT
  // =========================

  _renderWorkout(workout) {
    let html = `
      <li class="workout workout--${workout.type}" data-id="${workout.id}">

        <h2 class="workout__title">
          ${workout.description}
        </h2>

        <div class="workout__details">
          <span class="workout__icon">
            ${workout.type === 'running' ? '🏃‍♂️' : '🚴‍♀️'}
          </span>

          <span class="workout__value">
            ${workout.distance}
          </span>

          <span class="workout__unit">
            km
          </span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">
            ⏱
          </span>

          <span class="workout__value">
            ${workout.duration}
          </span>

          <span class="workout__unit">
            min
          </span>
        </div>
    `;

    // RUNNING
    if (workout.type === 'running') {
      html += `
        <div class="workout__details">
          <span class="workout__icon">
            ⚡️
          </span>

          <span class="workout__value">
            ${workout.pace.toFixed(1)}
          </span>

          <span class="workout__unit">
            min/km
          </span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">
            🦶🏼
          </span>

          <span class="workout__value">
            ${workout.cadence}
          </span>

          <span class="workout__unit">
            spm
          </span>
        </div>
      `;
    }

    // CYCLING
    if (workout.type === 'cycling') {
      html += `
        <div class="workout__details">
          <span class="workout__icon">
            ⚡️
          </span>

          <span class="workout__value">
            ${workout.speed.toFixed(1)}
          </span>

          <span class="workout__unit">
            km/h
          </span>
        </div>

        <div class="workout__details">
          <span class="workout__icon">
            ⛰
          </span>

          <span class="workout__value">
            ${workout.elevation}
          </span>

          <span class="workout__unit">
            m
          </span>
        </div>
      `;
    }

    // BUTTONS FOR BOTH
    html += `
        <div class="workout__actions">

          <button
            class="workout__btn workout__btn--edit"
            type="button"
          >
            ✏️ Edit
          </button>

          <button
            class="workout__btn workout__btn--delete"
            type="button"
          >
            🗑️ Delete
          </button>

        </div>

      </li>
    `;

    form.insertAdjacentHTML('afterend', html);
  }

  // =========================
  // MOVE TO WORKOUT
  // =========================

  _moveToPopup(e) {
    const workoutEl = e.target.closest('.workout');

    if (!workoutEl) return;

    if (e.target.closest('.workout__btn')) return;

    const workout = this.#workouts.find(
      work => work.id === workoutEl.dataset.id,
    );

    this.#map.setView(workout.coords, this.#mapZoomLevel, {
      animate: true,
      pan: {
        duration: 2,
      },
    });
  }

  // =========================
  // EDIT
  // =========================

  _editWorkout(e) {
    const editBtn = e.target.closest('.workout__btn--edit');

    if (!editBtn) return;

    const workoutEl = editBtn.closest('.workout');

    const id = workoutEl.dataset.id;

    const workout = this.#workouts.find(work => work.id === id);

    this.#editingWorkout = workout;

    inputType.value = workout.type;

    inputDistance.value = workout.distance;

    inputDuration.value = workout.duration;

    this._toggleElevationField(workout.type);

    if (workout.type === 'running') {
      inputCadence.value = workout.cadence;
    } else {
      inputElevation.value = workout.elevation;
    }

    form.classList.remove('hidden');

    inputDistance.focus();
  }

  // =========================
  // DELETE
  // =========================

  _deleteWorkout(e) {
    const deleteBtn = e.target.closest('.workout__btn--delete');

    if (!deleteBtn) return;

    const workoutEl = deleteBtn.closest('.workout');

    const id = workoutEl.dataset.id;

    const index = this.#workouts.findIndex(work => work.id === id);

    this.#workouts.splice(index, 1);

    const marker = this.#workoutMarkers.get(id);

    if (marker) {
      marker.remove();
    }

    this.#workoutMarkers.delete(id);

    workoutEl.remove();

    this._setLocalStorage();

    this._updateDeleteAllButton();
  }

  // =========================
  // LOCAL STORAGE
  // =========================

  _setLocalStorage() {
    localStorage.setItem('workouts', JSON.stringify(this.#workouts));
  }

  _getLocalStorage() {
    const data = JSON.parse(localStorage.getItem('workouts'));

    if (!data) return;

    this.#workouts = data.map(work => {
      if (work.type === 'running') {
        const workout = new Running(
          work.coords,
          work.distance,
          work.duration,
          work.cadence,
        );

        workout.date = new Date(work.date);
        workout.id = work.id;

        return workout;
      }

      if (work.type === 'cycling') {
        const workout = new Cycling(
          work.coords,
          work.distance,
          work.duration,
          work.elevation,
        );

        workout.date = new Date(work.date);
        workout.id = work.id;

        return workout;
      }
    });

    this.#workouts.forEach(work => {
      this._renderWorkout(work);
    });
  }

  // =========================
  // DELETE ALL
  // =========================

  reset() {
    localStorage.removeItem('workouts');

    location.reload();
  }

  _updateDeleteAllButton() {
    buttonDeleteall.style.display =
      this.#workouts.length > 0 ? 'block' : 'none';
  }
}

const app = new App();
