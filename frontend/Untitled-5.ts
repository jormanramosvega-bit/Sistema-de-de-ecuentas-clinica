document.addEventListener("DOMContentLoaded", () => {
  const sede = document.getElementById('filtroSede');
  const servicio = document.getElementById('filtroServicio');
  const pregunta = document.getElementById('filtroPregunta');
  const fecha = document.getElementById('filtroFecha');
  const inicio = document.getElementById('filtroInicio');
  const fin = document.getElementById('filtroFin');

  const bar = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: { labels: ['Sí', 'No', 'N/A'], datasets: [] },
    options: {
      plugins: {
        title: { display: true, text: 'Respuestas por tipo' },
        legend: { position: 'top' }
      }
    }
  });

  const pie = new Chart(document.getElementById('pieChart'), {
    type: 'pie',
    data: { labels: ['Sí', 'No', 'N/A'], datasets: [] },
    options: {
      plugins: {
        title: { display: true, text: 'Distribución porcentual' }
      }
    }
  });

  const line = new Chart(document.getElementById('lineChart'), {
    type: 'line',
    data: { labels: ['Sí', 'No', 'N/A'], datasets: [] },
    options: {
      plugins: {
        title: { display: true, text: 'Tendencia de respuestas' },
        legend: { position: 'top' }
      }
    }
  });

  const pieServicios = new Chart(document.getElementById('pieServicios'), {
    type: 'pie',
    data: { labels: [], datasets: [] },
    options: {
      plugins: {
        title: { display: true, text: 'Servicios con más respuestas positivas' },
        legend: { position: 'bottom' }
      }
    }
  });

  [sede, servicio, pregunta, fecha, inicio, fin].forEach(el => {
    if (el) el.addEventListener('change', () => {
      cargarResumen();
      cargarDatos();
      cargarServiciosPositivos();
    });
  });

  function cargarResumen() {
    const url = new URL('http://localhost:3000/resumen-panel');
    if (sede?.value) url.searchParams.append('sede', sede.value);
    if (servicio?.value) url.searchParams.append('servicio', servicio.value);
    if (pregunta?.value) url.searchParams.append('pregunta', pregunta.value);
    if (fecha?.value) {
      url.searchParams.append('inicio', fecha.value);
      url.searchParams.append('fin', fecha.value);
    }
    if (inicio?.value) url.searchParams.append('inicio', inicio.value);
    if (fin?.value) url.searchParams.append('fin', fin.value);

    fetch(url)
      .then(res => res.json())
      .then(data => {
        document.getElementById('pacientes').textContent = data.pacientes ?? 0;
        document.getElementById('chequeos').textContent = data.chequeos ?? 0;
        document.getElementById('positivas').textContent = (data.positivas ?? 0) + '%';
        document.getElementById('mejoras').textContent = data.mejoras ?? 0;
      })
      .catch(err => console.error("❌ Error al cargar panel resumen:", err));
  }

  function cargarDatos() {
    const url = new URL('http://localhost:3000/resumen-ambos');
    if (sede?.value) url.searchParams.append('sede', sede.value);
    if (servicio?.value) url.searchParams.append('servicio', servicio.value);
    if (pregunta?.value) url.searchParams.append('pregunta', pregunta.value);
    if (fecha?.value) url.searchParams.append('fecha', fecha.value);
    if (inicio?.value) url.searchParams.append('inicio', inicio.value);
    if (fin?.value) url.searchParams.append('fin', fin.value);

    fetch(url)
      .then(res => res.json())
      .then(data => {
        const pac = data.pacientes || { 'Sí': 0, 'No': 0, 'N/A': 0 };
        const chk = data.chequeos || { 'Sí': 0, 'No': 0, 'N/A': 0 };

        // Bar
        bar.data.datasets = [
          { label: 'Pacientes', data: [pac['Sí'], pac['No'], pac['N/A']], backgroundColor: '#3b82f6' },
          { label: 'Chequeos', data: [chk['Sí'], chk['No'], chk['N/A']], backgroundColor: '#10b981' }
        ];
        bar.update();

        // Pie
        pie.data.datasets = [{
          data: [
            (pac['Sí'] || 0) + (chk['Sí'] || 0),
            (pac['No'] || 0) + (chk['No'] || 0),
            (pac['N/A'] || 0) + (chk['N/A'] || 0)
          ],
          backgroundColor: ['#10b981', '#ef4444', '#facc15']
        }];
        pie.update();

        // Line
        line.data.datasets = [
          { label: 'Pacientes', data: [pac['Sí'], pac['No'], pac['N/A']], borderColor: '#6366f1', fill: false },
          { label: 'Chequeos', data: [chk['Sí'], chk['No'], chk['N/A']], borderColor: '#f97316', fill: false }
        ];
        line.update();

        // Tabla
        const totalPac = pac['Sí'] + pac['No'] + pac['N/A'];
        const totalChk = chk['Sí'] + chk['No'] + chk['N/A'];
        const pctPac = totalPac ? ((pac['Sí'] / totalPac) * 100).toFixed(1) + '%' : '0%';
        const pctChk = totalChk ? ((chk['Sí'] / totalChk) * 100).toFixed(1) + '%' : '0%';

        const rowPac = document.getElementById('rowPacientes');
        const rowChk = document.getElementById('rowChequeos');

        if (rowPac && rowChk) {
          rowPac.innerHTML = `
            <td><strong>Pacientes</strong></td>
            <td>${pac['Sí']}</td>
            <td>${pac['No']}</td>
            <td>${pac['N/A']}</td>
            <td>${totalPac}</td>
            <td>${pctPac}</td>
          `;
          rowChk.innerHTML = `
            <td><strong>Chequeos</strong></td>
            <td>${chk['Sí']}</td>
            <td>${chk['No']}</td>
            <td>${chk['N/A']}</td>
            <td>${totalChk}</td>
            <td>${pctChk}</td>
          `;
        }
      })
      .catch(err => console.error("❌ Error al cargar datos de gráficas:", err));
  }

  // Nueva función para cargar servicios con más respuestas "Sí"
  function cargarServiciosPositivos() {
    fetch('http://localhost:3000/servicios-positivos')
      .then(res => res.json())
      .then(data => {
        pieServicios.data.labels = data.map(item => item.servicio);
        pieServicios.data.datasets = [{
          data: data.map(item => item.si),
          backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#6366f1', '#ef4444', '#f43f5e']
        }];
        pieServicios.update();
      })
      .catch(err => console.error("❌ Error al cargar servicios positivos:", err));
  }

  // PDF
  const btnExportarPDF = document.getElementById('btnExportarPDF');
  if (btnExportarPDF) {
    btnExportarPDF.addEventListener('click', async () => {
      const container = document.querySelector('#graficas') || document.body;
      const canvas = await html2canvas(container, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(imgData);
      const imgWidth = pageWidth;
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

      pdf.addImage(imgData, 'PNG', 0, 10, imgWidth, Math.min(imgHeight, pageHeight - 20));
      pdf.save('dashboard.pdf');
    });
  }

  cargarResumen();
  cargarDatos();
  cargarServiciosPositivos();
});
