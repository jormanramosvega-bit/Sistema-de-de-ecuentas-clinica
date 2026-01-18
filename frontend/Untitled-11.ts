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

        bar.data.datasets = [
          { label: 'Pacientes', data: [pac['Sí'], pac['No'], pac['N/A']], backgroundColor: '#3b82f6' },
          { label: 'Chequeos', data: [chk['Sí'], chk['No'], chk['N/A']], backgroundColor: '#10b981' }
        ];
        bar.update();

        pie.data.datasets = [{
          data: [
            (pac['Sí'] || 0) + (chk['Sí'] || 0),
            (pac['No'] || 0) + (chk['No'] || 0),
            (pac['N/A'] || 0) + (chk['N/A'] || 0)
          ],
          backgroundColor: ['#10b981', '#ef4444', '#facc15']
        }];
        pie.update();

        line.data.datasets = [
          { label: 'Pacientes', data: [pac['Sí'], pac['No'], pac['N/A']], borderColor: '#6366f1', fill: false },
          { label: 'Chequeos', data: [chk['Sí'], chk['No'], chk['N/A']], borderColor: '#f97316', fill: false }
        ];
        line.update();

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

  // PDF Exportación mejorada
  const btnExportarPDF = document.getElementById('btnExportarPDF');
if (btnExportarPDF) {
  btnExportarPDF.addEventListener('click', async () => {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');

    const elementos = [
      { id: 'pacienteChart', titulo: 'Evaluación de Pacientes' },
      { id: 'chequeoChart', titulo: 'Lista de Chequeo' },
      { id: 'stackedChart', titulo: 'Comparativa Apilada de Respuestas' },
      { id: 'radarChart', titulo: 'Radar de Respuestas' },
      { id: 'serviciosPieChart', titulo: 'Servicios con Más Respuestas Positivas' }
    ];

    const ancho = 180; // tamaño adaptado a A4
    const alto = 90;   // 2 por hoja (90 + 10 de espacio)

    for (let i = 0; i < elementos.length; i++) {
      const { id, titulo } = elementos[i];
      const canvasEl = document.getElementById(id);
      if (!canvasEl) continue;

      const canvas = await html2canvas(canvasEl, { scale: 3 });
      const imgData = canvas.toDataURL('image/png');

      const posY = (i % 2 === 0) ? 20 : 130;

      pdf.setFontSize(12);
      pdf.text(titulo, 105, posY - 5, { align: 'center' });
      pdf.addImage(imgData, 'PNG', 15, posY, ancho, alto);

      if (i % 2 === 1 && i !== elementos.length - 1) {
        pdf.addPage();
      }
    }

    // Añadir la tabla resumen en una última página
    const tabla = document.getElementById('tablaResumen');
    if (tabla) {
      pdf.addPage();
      const tablaCanvas = await html2canvas(tabla, { scale: 2 });
      const tablaImg = tablaCanvas.toDataURL('image/png');

      pdf.setFontSize(14);
      pdf.text('Tabla Resumen', 105, 20, { align: 'center' });
      pdf.addImage(tablaImg, 'PNG', 10, 30, 190, 0);
    }

    pdf.save('graficas_dashboard.pdf');
  });
}

  cargarResumen();
  cargarDatos();
  cargarServiciosPositivos();
});
