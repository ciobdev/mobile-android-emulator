const dockerBadge = document.getElementById('docker-badge');
const dockerDetails = document.getElementById('docker-details');
const containerBadge = document.getElementById('container-badge');
const btnStart = document.getElementById('btn-start');
const btnStop = document.getElementById('btn-stop');
const btnRefresh = document.getElementById('btn-refresh');

async function updateStatus() {
  if (!window.desktopApi) {
    dockerDetails.innerText = 'Desktop API bridge is not available (running outside Electron).';
    return;
  }

  // 1. Doctor status
  const doc = await window.desktopApi.runDoctor();
  if (doc.dockerRunning) {
    dockerBadge.className = 'status-badge status-online';
    dockerBadge.innerText = 'ONLINE';
    dockerDetails.innerHTML = `Docker Engine v${doc.version || 'Active'} | OS: ${doc.os || 'Linux/Windows'} | CPUs: ${doc.cpus || 'N/A'} | RAM: ${doc.memoryMb ? doc.memoryMb + ' MB' : 'N/A'}`;
  } else {
    dockerBadge.className = 'status-badge status-offline';
    dockerBadge.innerText = 'OFFLINE';
    dockerDetails.innerText = doc.error || 'Docker is not reachable. Please start Docker Desktop.';
  }

  // 2. Container status
  const cont = await window.desktopApi.checkContainer('mobile-android-sdk');
  if (cont.running) {
    containerBadge.className = 'status-badge status-online';
    containerBadge.innerText = 'RUNNING (ONLINE)';
  } else {
    containerBadge.className = 'status-badge status-offline';
    containerBadge.innerText = `OFFLINE (${cont.status})`;
  }
}

btnStart.addEventListener('click', async () => {
  btnStart.disabled = true;
  btnStart.innerText = '⏳ Launching Container...';
  await window.desktopApi.startContainer('mobile-android-sdk');
  btnStart.disabled = false;
  btnStart.innerText = '🚀 Start / Restart Emulator';
  await updateStatus();
});

btnStop.addEventListener('click', async () => {
  btnStop.disabled = true;
  await window.desktopApi.stopContainer('mobile-android-sdk');
  btnStop.disabled = false;
  await updateStatus();
});

btnRefresh.addEventListener('click', updateStatus);

// Initial status check
updateStatus();
setInterval(updateStatus, 5000);
