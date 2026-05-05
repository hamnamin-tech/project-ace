// Compass and Qibla Direction Finder

class CompassApp {
  constructor() {
    this.compassFace = document.getElementById('compassFace');
    this.needle = document.getElementById('needle');
    this.targetSelect = document.getElementById('targetSelect');
    this.startButton = document.getElementById('startButton');
    this.resetButton = document.getElementById('resetButton');
    this.headingValue = document.getElementById('headingValue');
    this.targetValue = document.getElementById('targetValue');
    this.turnValue = document.getElementById('turnValue');
    this.gyroValue = document.getElementById('gyroValue');
    this.infoText = document.getElementById('infoText');

    this.currentHeading = 0;
    this.lastHeading = null;
    this.targetBearing = 0;
    this.userLocation = null;
    this.isActive = false;
    this.orientationListenerAdded = false;

    this.orientationSupported = typeof DeviceOrientationEvent !== 'undefined';
    this.permissionRequired = this.orientationSupported && typeof DeviceOrientationEvent.requestPermission === 'function';

    // Mecca coordinates for Qibla
    this.meccaLat = 21.4225;
    this.meccaLon = 39.8262;

    // Approximate continent centers for direction calculation
    this.continentCoords = {
      'north-america': { lat: 40, lon: -100 },
      'south-america': { lat: -15, lon: -60 },
      'europe': { lat: 50, lon: 10 },
      'asia': { lat: 35, lon: 100 },
      'africa': { lat: 0, lon: 20 },
      'australia': { lat: -25, lon: 135 },
      'antarctica': { lat: -80, lon: 0 }
    };

    this.init();
  }

  init() {
    this.startButton.addEventListener('click', () => this.start());
    this.resetButton.addEventListener('click', () => this.reset());
    this.targetSelect.addEventListener('change', () => this.updateTarget());

    if (!this.orientationSupported) {
      this.infoText.textContent = 'Device orientation not supported. Compass still works, but needle motion will not update live.';
    } else if (this.permissionRequired) {
      this.infoText.textContent = 'Tap Start and grant motion permission for gyro needle movement and live direction updates.';
    } else {
      this.addOrientationListener();
      this.infoText.textContent = 'Tap Start to enable location and live compass motion.';
    }

    this.updateTarget();
  }

  async start() {
    if (this.isActive) return;

    try {
      this.isActive = true;
      this.startButton.disabled = true;
      this.startButton.textContent = 'Getting location...';

      if (this.permissionRequired && !this.orientationListenerAdded) {
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission !== 'granted') {
          this.infoText.textContent = 'Motion permission denied. Live gyro motion is unavailable, but direction values may still update.';
        } else {
          this.addOrientationListener();
        }
      }

      // Get user location
      const position = await this.getCurrentPosition();
      this.userLocation = {
        lat: position.coords.latitude,
        lon: position.coords.longitude
      };

      this.startButton.textContent = 'Active';
      this.infoText.textContent = 'Compass is active. Rotate your device to see the needle point to the target direction and turn guidance update live.';

      this.updateTarget();

    } catch (error) {
      console.error('Error getting location:', error);
      this.infoText.textContent = 'Unable to get your location. Please enable location services and try again.';
      this.reset();
    }
  }

  reset() {
    this.isActive = false;
    this.userLocation = null;
    this.currentHeading = 0;
    this.lastHeading = null;
    this.targetBearing = 0;
    this.startButton.disabled = false;
    this.startButton.textContent = 'Start direction search';
    this.headingValue.textContent = '--';
    this.turnValue.textContent = 'Press start';
    this.gyroValue.textContent = 'Waiting';
    this.infoText.textContent = 'Your browser location and heading data will power the compass. If your device does not support orientation, use the bearing readout as a guide.';
    this.updateCompassRotation(0);
    this.updateNeedleRotation(0);
  }

  getCurrentPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      });
    });
  }

  handleOrientation(event) {
    if (!this.isActive) return;

    let heading = event.alpha;
    if (event.webkitCompassHeading) {
      heading = event.webkitCompassHeading;
    }

    if (heading === null || heading === undefined) return;

    this.currentHeading = heading;
    this.headingValue.textContent = Math.round(heading) + '°';
    this.updateCompassRotation(heading);
    this.updateTurnDirection();
    this.updateGyroStatus(heading);
  }

  updateCompassRotation(heading) {
    this.compassFace.style.transform = `rotate(${-heading}deg)`;
  }

  updateNeedleRotation(targetBearing) {
    // Needle should point to target relative to north
    // Since compass face rotates with device, needle rotation is absolute
    this.needle.style.transform = `translate(-50%, -70px) rotate(${targetBearing}deg)`;
  }

  updateTarget() {
    const target = this.targetSelect.value;
    this.targetValue.textContent = this.getTargetDisplayName(target);

    if (!this.userLocation) {
      this.targetBearing = this.getCardinalBearing(target);
    } else {
      this.targetBearing = this.calculateTargetBearing(target);
    }

    this.updateNeedleRotation(this.targetBearing);
    this.updateTurnDirection();
    this.gyroValue.textContent = this.isActive ? 'Live needle motion active' : 'Waiting';
  }

  addOrientationListener() {
    if (this.orientationListenerAdded) return;
    window.addEventListener('deviceorientation', (event) => this.handleOrientation(event));
    if ('ondeviceorientationabsolute' in window) {
      window.addEventListener('deviceorientationabsolute', (event) => this.handleOrientation(event));
    }
    this.orientationListenerAdded = true;
  }

  updateGyroStatus(heading) {
    if (this.lastHeading === null) {
      this.gyroValue.textContent = 'Needle ready';
    } else {
      const motion = Math.round(Math.abs((heading - this.lastHeading + 540) % 360 - 180));
      if (motion > 3) {
        this.gyroValue.textContent = `Needle moving ${motion}°`; 
      } else {
        this.gyroValue.textContent = 'Needle steady';
      }
    }
    this.lastHeading = heading;
  }

  getTargetDisplayName(target) {
    const names = {
      'qibla': 'Qibla direction',
      'north': 'North',
      'east': 'East',
      'south': 'South',
      'west': 'West',
      'north-america': 'North America',
      'south-america': 'South America',
      'europe': 'Europe',
      'asia': 'Asia',
      'africa': 'Africa',
      'australia': 'Australia',
      'antarctica': 'Antarctica'
    };
    return names[target] || target;
  }

  getCardinalBearing(target) {
    const bearings = {
      'north': 0,
      'east': 90,
      'south': 180,
      'west': 270
    };
    return bearings[target] || 0;
  }

  calculateTargetBearing(target) {
    if (target === 'qibla') {
      return this.getBearing(this.userLocation.lat, this.userLocation.lon, this.meccaLat, this.meccaLon);
    } else if (this.continentCoords[target]) {
      const coords = this.continentCoords[target];
      return this.getBearing(this.userLocation.lat, this.userLocation.lon, coords.lat, coords.lon);
    } else {
      return this.getCardinalBearing(target);
    }
  }

  getBearing(lat1, lon1, lat2, lon2) {
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const lat1Rad = lat1 * Math.PI / 180;
    const lat2Rad = lat2 * Math.PI / 180;

    const x = Math.sin(dLon) * Math.cos(lat2Rad);
    const y = Math.cos(lat1Rad) * Math.sin(lat2Rad) - Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);

    const bearing = Math.atan2(x, y) * 180 / Math.PI;
    return (bearing + 360) % 360;
  }

  updateTurnDirection() {
    if (!this.isActive) return;

    const diff = (this.targetBearing - this.currentHeading + 360) % 360;

    let direction = '';
    let degrees = Math.round(diff);

    if (degrees <= 5 || degrees >= 355) {
      direction = 'On target';
    } else if (degrees < 180) {
      direction = `Turn right ${degrees}°`;
    } else {
      direction = `Turn left ${360 - degrees}°`;
    }

    this.turnValue.textContent = direction;
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new CompassApp();
});