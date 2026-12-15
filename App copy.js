
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Image, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createClient } from '@supabase/supabase-js';
import { jsPDF } from 'jspdf';
import { Asset } from 'expo-asset';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
const ansoLogoAsset = require('./assets/anso-logo.png');

const WINE = '#781d26';
const DARK = '#242326';
const MUTED = '#77747a';
const money = n => Number(n || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

// Convierte lo tecleado en centavos.
// Ejemplo: "1234" = 12.34 pesos.
const priceInputToNumber = value => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return Number(digits || 0) / 100;
};

// Presenta siempre el precio con formato de moneda.
const priceInputDisplay = value => money(value);


const dateToday = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const newItem = () => ({ id: `${Date.now()}-${Math.random()}`, cantidad: '1', descripcion: '', precio: '0' });

const emptyQuote = numero => ({
  id: null,
  numero,
  fecha: dateToday(),
  cliente: '',
  domicilio: '',
  rfc: '',
  telefono: '',
  pagado: false,
  notas: 'Condiciones 70% de anticipo del Proyecto y el resto sobre avance.\nNotas del Proyecto.',
  partidas: [newItem()]
});

const amount = item => Math.max(0, Number(item.cantidad || 0)) * Math.max(0, Number(item.precio || 0));

function numberWords(value) {
  const n = Math.round(Number(value || 0) * 100) / 100;
  const whole = Math.floor(n);
  const cents = Math.round((n - whole) * 100);

  const units = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
  const tens = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const hundreds = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

  function under1000(x) {
    if (x === 0) return '';
    if (x === 100) return 'cien';
    if (x < 10) return units[x];
    if (x < 20) return ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve'][x - 10];
    if (x < 30) return x === 20 ? 'veinte' : 'veinti' + units[x - 20];
    if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? ' y ' + units[x % 10] : '');
    return hundreds[Math.floor(x / 100)] + (x % 100 ? ' ' + under1000(x % 100) : '');
  }

  function words(x) {
    if (x === 0) return 'cero';

    const parts = [];
    const millions = Math.floor(x / 1000000);
    const thousands = Math.floor((x % 1000000) / 1000);
    const rest = x % 1000;

    if (millions) parts.push(millions === 1 ? 'un millón' : under1000(millions) + ' millones');
    if (thousands) parts.push(thousands === 1 ? 'mil' : under1000(thousands) + ' mil');
    if (rest) parts.push(under1000(rest));

    return parts.join(' ');
  }

  return `${words(whole).toUpperCase()} PESOS ${String(cents).padStart(2, '0')}/100 M.N.`;
}



async function generatePDF(q, subtotal, mode = 'download') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });

  // Cargar logotipo oficial.
  const logoAsset = Asset.fromModule(ansoLogoAsset);
  await logoAsset.downloadAsync();

  const logoUri = logoAsset.localUri || logoAsset.uri;
  const logoImage = new window.Image();

  await new Promise((resolve, reject) => {
    logoImage.onload = resolve;
    logoImage.onerror = () => reject(new Error('No se pudo cargar el logotipo de ANSO.'));
    logoImage.src = logoUri;
  });

  const pageW = 215.9;
  const pageH = 279.4;

  const x0 = 14;
  const x1 = 31;
  const x2 = 142;
  const x3 = 174;
  const x4 = 202;

  const tableTop = 114;
  const contentStart = 128;
  const tableBottom = 236;

  // Espacio reservado para los conceptos.
  // El pie de página queda reservado para la última página.
  const contentLimit = 232;

  const lineHeight = 3.6;
  const rowSpacing = 3.2;
  const minRowHeight = 6.3;

  const line = (x1p, y1p, x2p, y2p, w = 0.55) => {
    doc.setDrawColor(120, 29, 38);
    doc.setLineWidth(w);
    doc.line(x1p, y1p, x2p, y2p);
  };

  const rect = (x, y, w, h, r = 2) => {
    doc.setDrawColor(120, 29, 38);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, y, w, h, r, r);
  };

  const txt = (s, x, y, size = 8, style = 'normal', color = [35, 35, 35]) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(String(s ?? ''), x, y);
  };

  function drawPageHeader() {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');

    // Encabezado de marca.
    doc.addImage(logoImage, 'PNG', 14, 10, 42, 30.9);
    txt('ARQUITECTURA SUSTENTABLE', 72, 16, 16, 'bold');
    txt('Proyecto y Construcción', 84, 24, 13, 'bold');

    doc.setFillColor(120, 29, 38);
    doc.rect(67, 27, 135, 7, 'F');

    txt(
      'calidad, eficiencia y confianza para tu confort es nuestro compromiso',
      70, 31.8, 7, 'bold', [255, 255, 255]
    );

    txt('Arq. Olga Angulo Solis', 67, 43, 10, 'bold');
    txt('Cel. 55 1499-3966', 139, 43, 9, 'bold');
    txt('olgaangulosolis@yahoo.com.mx', 128, 49, 8, 'bold');
    txt('Bulevar Jorobas a Huehuetoca Km 31.5 Barrio Saltillo', 119, 54, 6, 'bold');
    txt('C.P. 54680, Huehuetoca, Edo. de México, R.F.C. AUSO 610929KA7', 95, 58, 5.6, 'bold');
    txt('C.U.R.P. AUSO610929MDFNLL08', 137, 62, 5.6, 'bold');
    txt('AVALÚOS, CONSTRUCCIÓN, DECORACIÓN Y MANTENIMIENTO', 15, 68, 7, 'bold');

    // Datos del cliente y recibo.
    rect(14, 72, 116, 38);
    line(14, 82, 130, 82);
    line(14, 91, 130, 91);
    line(14, 100, 130, 100);

    txt('CLIENTE:', 16, 79, 7, 'bold');
    txt(q.cliente, 34, 79, 8);
    txt('DOMICILIO:', 16, 88, 7, 'bold');
    txt(q.domicilio, 38, 88, 7);
    txt('RFC:', 16, 107, 7, 'bold');
    txt(q.rfc, 27, 107, 7);
    txt('TEL.:', 84, 107, 7, 'bold');
    txt(q.telefono, 96, 107, 7);

    rect(133, 72, 69, 16);
    txt('N° de Recibo:', 136, 78, 9, 'bold');
    txt(q.numero, 160, 78, 9);

    rect(133, 91, 69, 19);
    txt('Fecha de Expedición:', 136, 97, 8, 'bold');
    txt(q.fecha, 136, 104, 8);
  }

  function drawTable() {
    rect(x0, tableTop, x4 - x0, tableBottom - tableTop, 2.5);

    line(x0, 122, x4, 122, 0.8);
    [x1, x2, x3].forEach(x => line(x, tableTop, x, tableBottom, 0.6));

    txt('CANT.', 17, 119, 8, 'bold');
    txt('DESCRIPCIÓN', 82, 119, 8, 'bold');
    txt('P. UNITARIO', 146, 119, 7.5, 'bold');
    txt('IMPORTE', 181, 119, 8, 'bold');
  }

  function startPage() {
    drawPageHeader();
    drawTable();
    return contentStart;
  }

  function addPage() {
    doc.addPage();
    return startPage();
  }

  // Recuperar TODOS los conceptos con contenido.
  const rows = (q.partidas || []).filter(p =>
    String(p.descripcion || '').trim() !== '' ||
    Number(p.precio || 0) !== 0
  );

  let y = startPage();

  // Dibujar todos los conceptos, sin límite de cantidad.
  rows.forEach((p) => {
    const descripcion = String(p.descripcion || '').trim();
    const descLines = descripcion
      ? doc.splitTextToSize(descripcion, 106)
      : [''];

    // Altura necesaria para el concepto completo.
    const requiredHeight = Math.max(
      minRowHeight,
      descLines.length * lineHeight + rowSpacing
    );

    // Si no cabe el concepto completo, comenzar en otra página.
    if (y + requiredHeight > contentLimit) {
      y = addPage();
    }

    // Conceptos excepcionalmente largos también pueden continuar
    // en páginas adicionales sin perder líneas.
    let lineIndex = 0;
    let firstPart = true;

    while (lineIndex < descLines.length) {
      const availableHeight = contentLimit - y;
      const availableLines = Math.floor(
        (availableHeight - rowSpacing) / lineHeight
      );

      if (availableLines <= 0) {
        y = addPage();
        continue;
      }

      const chunk = descLines.slice(
        lineIndex,
        lineIndex + availableLines
      );

      // Cantidad, precio e importe aparecen una sola vez,
      // al principio del concepto.
      if (firstPart) {
        txt(p.cantidad, 17, y, 7);
        txt(money(p.precio), 144, y, 7);
        txt(money(amount(p)), 176, y, 7);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(35, 35, 35);
      doc.text(chunk, 33, y, { lineHeightFactor: 1.15 });

      const usedHeight = Math.max(
        minRowHeight,
        chunk.length * lineHeight + rowSpacing
      );

      y += usedHeight;
      lineIndex += chunk.length;
      firstPart = false;

      // Si todavía faltan líneas de este concepto,
      // continuar en una página nueva.
      if (lineIndex < descLines.length) {
        y = addPage();
      }
    }
  });


  // El pie de página se dibuja una sola vez, en la última página.
  function drawFooter() {
    rect(14, 239, 188, 13, 1.5);
    txt('IMPORTE CON LETRA:', 16, 244, 6.5, 'bold');

    const wordsLines = doc.splitTextToSize(numberWords(subtotal), 178);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(35, 35, 35);
    doc.text(wordsLines, 16, 248);

    doc.setFillColor(120, 29, 38);
    doc.roundedRect(14, 254, 110, 14, 1.5, 1.5, 'F');
    const notesLines = doc.splitTextToSize(q.notas || '', 102);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(notesLines.slice(0, 3), 18, 259);

    rect(132, 254, 70, 22);
    line(132, 264, 202, 264);
    txt('SUB-TOTAL', 136, 260, 8, 'bold');
    txt(money(subtotal), 169, 260, 9, 'bold');
    txt('TOTAL', 146, 272, 10, 'bold');
    txt(money(subtotal), 169, 272, 9, 'bold');
    line(69, 274, 130, 274, 0.5);
    txt('RECIBÍ DE CONFORMIDAD', 86, 278, 6.5, 'bold');
  }

  drawFooter();

  // Numeración y marca de agua en todas las páginas.
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(120, 29, 38);
    doc.text(`Página ${page} de ${totalPages}`, 201, 276.5, { align: 'right' });

    if (q.pagado) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(48);
      doc.setTextColor(220, 130, 130);
      doc.text('PAGADO', pageW / 2, pageH / 2, {
        align: 'center',
        angle: -35
      });
    }
  }

  const fileName = `ANSO-${q.numero || 'cotizacion'}.pdf`;

  if (mode === 'download') {
    doc.save(fileName);
    return null;
  }

  // El modo de visualización crea una URL temporal sin descargar el archivo.
  const pdfBlob = doc.output('blob');
  return URL.createObjectURL(pdfBlob);
}







function Field({ label, value, onChange, placeholder, multiline = false, keyboardType, containerStyle }) {
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={String(value ?? '')}
        onChangeText={onChange}
        placeholder={placeholder || label}
        placeholderTextColor="#aaa6aa"
        multiline={multiline}
        keyboardType={keyboardType}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}



function DatePickerField({ label, value, onChange, containerStyle }) {
  const [open, setOpen] = useState(false);

  const parseDate = (date) => {
    if (!date) return new Date();
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const d = parseDate(value);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const selectedDate = parseDate(value);

  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril',
    'Mayo', 'Junio', 'Julio', 'Agosto',
    'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const weekDays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();

  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarDays = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ];

  while (calendarDays.length % 7 !== 0) {
    calendarDays.push(null);
  }

  const formatDate = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const displayDate = value
    ? selectedDate.toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
    : 'Seleccionar fecha';

  function changeMonth(offset) {
    setVisibleMonth(new Date(year, month + offset, 1));
  }

  function selectDay(day) {
    const selected = new Date(year, month, day);
    onChange(formatDate(selected));
    setOpen(false);
  }

  function selectToday() {
    const today = new Date();
    onChange(formatDate(today));
    setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setOpen(false);
  }

  return (
    <View style={[styles.datePickerField, containerStyle]}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        onPress={() => setOpen(!open)}
        style={[
          styles.datePickerTrigger,
          open && styles.datePickerTriggerActive
        ]}
      >
        <View style={styles.datePickerIcon}>
          <Text style={styles.datePickerIconText}>▦</Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={[
            styles.datePickerValue,
            !value && { color: '#aaa6aa' }
          ]}>
            {displayDate}
          </Text>
          <Text style={styles.datePickerHint}>
            {value || 'Pulsa para elegir una fecha'}
          </Text>
        </View>

        <Text style={styles.datePickerChevron}>
          {open ? '⌃' : '⌄'}
        </Text>
      </Pressable>



      {open && (
        <Modal
          transparent
          visible={open}
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setOpen(false)}
        >
          <Pressable
            style={styles.calendarOverlay}
            onPress={() => setOpen(false)}
          >
            <Pressable
              style={styles.calendarModal}
              onPress={(event) => event.stopPropagation()}
            >
              <View style={styles.calendarHeader}>
                <Pressable
                  onPress={() => changeMonth(-1)}
                  style={styles.calendarArrow}
                >
                  <Text style={styles.calendarArrowText}>‹</Text>
                </Pressable>

                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.calendarMonth}>
                    {monthNames[month]}
                  </Text>
                  <Text style={styles.calendarYear}>{year}</Text>
                </View>

                <Pressable
                  onPress={() => changeMonth(1)}
                  style={styles.calendarArrow}
                >
                  <Text style={styles.calendarArrowText}>›</Text>
                </Pressable>
              </View>

              <View style={styles.calendarGrid}>
                {weekDays.map((day, index) => (
                  <View key={`weekday-${index}`} style={styles.calendarCell}>
                    <Text style={styles.calendarWeekDay}>{day}</Text>
                  </View>
                ))}

                {calendarDays.map((day, index) => {
                  if (!day) {
                    return (
                      <View key={`empty-${index}`} style={styles.calendarCell} />
                    );
                  }

                  const isSelected =
                    selectedDate.getFullYear() === year &&
                    selectedDate.getMonth() === month &&
                    selectedDate.getDate() === day;

                  const today = new Date();
                  const isToday =
                    today.getFullYear() === year &&
                    today.getMonth() === month &&
                    today.getDate() === day;

                  return (
                    <Pressable
                      key={`day-${day}`}
                      onPress={() => selectDay(day)}
                      style={[
                        styles.calendarCell,
                        styles.calendarDay,
                        isSelected && styles.calendarDaySelected,
                        isToday && !isSelected && styles.calendarDayToday
                      ]}
                    >
                      <Text style={[
                        styles.calendarDayText,
                        isSelected && styles.calendarDayTextSelected,
                        isToday && !isSelected && styles.calendarDayTextToday
                      ]}>
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.calendarFooter}>
                <Pressable
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                >
                  <Text style={styles.calendarClear}>Limpiar</Text>
                </Pressable>

                <Pressable
                  onPress={selectToday}
                  style={styles.calendarTodayButton}
                >
                  <Text style={styles.calendarTodayText}>Hoy</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}





    </View>
  );
}



function Button({ title, onPress, kind = 'primary', small = false, disabled = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        kind === 'secondary' && styles.secondaryButton,
        kind === 'danger' && styles.dangerButton,
        kind === 'paid' && styles.paidButton,
        small && styles.smallButton,
        disabled && { opacity: 0.45 }
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          kind !== 'primary' && kind !== 'paid' && styles.secondaryText,
          kind === 'paid' && styles.paidButtonText
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [quotes, setQuotes] = useState([]);
  const [screen, setScreen] = useState('list');
  const [quote, setQuote] = useState(emptyQuote('COT-0001'));
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  // Estado de los modales y acciones del PDF.
  const [pdfMenuQuote, setPdfMenuQuote] = useState(null);
  const [pdfPreviewQuote, setPdfPreviewQuote] = useState(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
  const [pdfMenuVisible, setPdfMenuVisible] = useState(false);
  const [pdfPreviewVisible, setPdfPreviewVisible] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const pdfMenuScale = useRef(new Animated.Value(0.88)).current;
  const pdfPreviewScale = useRef(new Animated.Value(0.94)).current;

  const subtotal = useMemo(
    () => (quote.partidas || []).reduce((s, p) => s + amount(p), 0),
    [quote.partidas]
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadQuotes();
  }, [session]);

  async function loadQuotes() {
    const { data, error } = await supabase
      .from('cotizaciones')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) notify(error.message);
    else setQuotes(data || []);
  }

  function notify(message) {
    if (Platform.OS === 'web') window.alert(message);
    else Alert.alert('ANSO', message);
  }

  async function login() {
    if (!email.trim() || !password) {
      return notify('Escribe tu correo y contraseña.');
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });

    setLoading(false);

    if (error) notify(error.message);
  }

  async function saveQuote() {
    if (!quote.cliente.trim()) {
      return notify('Escribe el nombre del cliente.');
    }

    if (!(quote.partidas || []).some(p => p.descripcion.trim())) {
      return notify('Agrega al menos un concepto.');
    }

    setSaving(true);

    const payload = {
      user_id: session.user.id,
      numero: quote.numero,
      fecha: quote.fecha,
      cliente: quote.cliente,
      domicilio: quote.domicilio,
      rfc: quote.rfc,
      telefono: quote.telefono,
      notas: quote.notas,
      partidas: quote.partidas,
      pagado: Boolean(quote.pagado),
      subtotal,
      total: subtotal,
      updated_at: new Date().toISOString()
    };

    let result;

    if (quote.id) {
      result = await supabase
        .from('cotizaciones')
        .update(payload)
        .eq('id', quote.id);
    } else {
      result = await supabase
        .from('cotizaciones')
        .insert(payload);
    }

    setSaving(false);

    if (result.error) return notify(result.error.message);

    await loadQuotes();
    setScreen('list');
    notify('Cotización guardada.');
  }

  function startNew() {
    const next = `COT-${String(Date.now()).slice(-6)}`;
    setQuote(emptyQuote(next));
    setScreen('editor');
  }

  function editQuote(q) {
    setQuote({
      ...q,
      pagado: Boolean(q.pagado),
      partidas: Array.isArray(q.partidas) && q.partidas.length
        ? q.partidas
        : [newItem()]
    });

    setScreen('editor');
  }

  async function deleteQuote(q) {
    const ok = Platform.OS === 'web'
      ? window.confirm(`¿Eliminar ${q.numero}?`)
      : true;

    if (!ok) return;

    const { error } = await supabase
      .from('cotizaciones')
      .delete()
      .eq('id', q.id);

    if (error) notify(error.message);
    else loadQuotes();
  }

  // Cambia el estado de pago directamente desde la lista.
  async function togglePaid(q) {
    const nuevoEstado = !q.pagado;

    const { error } = await supabase
      .from('cotizaciones')
      .update({
        pagado: nuevoEstado,
        updated_at: new Date().toISOString()
      })
      .eq('id', q.id);

    if (error) {
      notify(error.message);
      return;
    }

    setQuotes(prev =>
      prev.map(item =>
        item.id === q.id
          ? { ...item, pagado: nuevoEstado }
          : item
      )
    );
  }

  function update(field, value) {
    setQuote(prev => ({ ...prev, [field]: value }));
  }

  function updateItem(id, field, value) {
    setQuote(prev => ({
      ...prev,
      partidas: prev.partidas.map(p =>
        p.id === id ? { ...p, [field]: value } : p
      )
    }));
  }

  function addItem() {
    update('partidas', [...quote.partidas, newItem()]);
  }

  function removeItem(id) {
    const next = quote.partidas.filter(p => p.id !== id);
    update('partidas', next.length ? next : [newItem()]);
  }

  function openPdfMenu(q) {
    setPdfMenuQuote(q);
    setPdfMenuVisible(true);
    pdfMenuScale.setValue(0.88);
    requestAnimationFrame(() => {
      Animated.spring(pdfMenuScale, {
        toValue: 1,
        friction: 7,
        tension: 85,
        useNativeDriver: true
      }).start();
    });
  }

  function closePdfMenu() {
    Animated.timing(pdfMenuScale, {
      toValue: 0.92,
      duration: 120,
      useNativeDriver: true
    }).start(() => {
      setPdfMenuVisible(false);
      setPdfMenuQuote(null);
    });
  }

  async function downloadSelectedPDF() {
    if (!pdfMenuQuote || pdfLoading) return;
    setPdfLoading(true);
    try {
      const total = Number(pdfMenuQuote.total ?? pdfMenuQuote.subtotal ?? 0);
      await generatePDF(pdfMenuQuote, total, 'download');
      closePdfMenu();
    } catch (error) {
      notify(error?.message || 'No se pudo generar el PDF.');
    } finally {
      setPdfLoading(false);
    }
  }

  async function visualizeSelectedPDF() {
    if (!pdfMenuQuote || pdfLoading) return;
    setPdfLoading(true);
    try {
      const selectedQuote = pdfMenuQuote;
      const total = Number(selectedQuote.total ?? selectedQuote.subtotal ?? 0);
      const url = await generatePDF(selectedQuote, total, 'preview');
      if (!url) throw new Error('No se pudo preparar la vista previa.');

      setPdfPreviewQuote(selectedQuote);
      setPdfPreviewUrl(url);
      setPdfMenuVisible(false);
      setPdfMenuQuote(null);
      setPdfPreviewVisible(true);
      pdfPreviewScale.setValue(0.94);
      requestAnimationFrame(() => {
        Animated.spring(pdfPreviewScale, {
          toValue: 1,
          friction: 8,
          tension: 75,
          useNativeDriver: true
        }).start();
      });
    } catch (error) {
      notify(error?.message || 'No se pudo visualizar el PDF.');
    } finally {
      setPdfLoading(false);
    }
  }

  function closePdfPreview() {
    setPdfPreviewVisible(false);
    setPdfPreviewQuote(null);
    if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    setPdfPreviewUrl(null);
  }

  async function downloadPreviewPDF() {
    if (!pdfPreviewQuote || pdfLoading) return;
    setPdfLoading(true);
    try {
      const total = Number(pdfPreviewQuote.total ?? pdfPreviewQuote.subtotal ?? 0);
      await generatePDF(pdfPreviewQuote, total, 'download');
    } catch (error) {
      notify(error?.message || 'No se pudo descargar el PDF.');
    } finally {
      setPdfLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={WINE} />
        <Text style={styles.muted}>Cargando ANSO…</Text>
      </View>
    );
  }

  if (!supabase) {
    return (
      <View style={styles.center}>
        <View style={styles.setupCard}>
          <Brand />
          <Text style={styles.heading}>Conecta tu proyecto Supabase</Text>
          <Text style={styles.muted}>
            Crea un archivo .env a partir de .env.example, agrega la URL y la clave pública de Supabase y reinicia Expo.
          </Text>
        </View>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <View style={styles.loginCard}>
          <Brand />
          <Text style={styles.heading}>Bienvenido</Text>
          <Text style={styles.muted}>Inicia sesión para administrar tus cotizaciones.</Text>

          <Field label="Correo electrónico" value={email} onChange={setEmail} />
          <Field label="Contraseña" value={password} onChange={setPassword} />

          <Button title="Iniciar sesión" onPress={login} />
        </View>
      </View>
    );
  }

  const filtered = quotes.filter(q =>
    `${q.numero} ${q.cliente}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.app}>
      <StatusBar style="dark" />

      <View style={styles.topbar}>
        <Brand compact />

        <View style={styles.topActions}>
          <Text style={styles.userEmail}>{session.user.email}</Text>
          <Button
            title="Salir"
            kind="secondary"
            small
            onPress={() => supabase.auth.signOut()}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {screen === 'list' ? (
          <>
            <View style={styles.pageHeading}>
              <View>
                <Text style={styles.eyebrow}>PANEL DE CONTROL</Text>
                <Text style={styles.heading}>Cotizaciones</Text>
                <Text style={styles.muted}>Administra tus presupuestos de ANSO.</Text>
              </View>

              <Button title="+ Nueva cotización" onPress={startNew} />
            </View>

            <View style={styles.statsRow}>
              <Stat label="Cotizaciones" value={quotes.length} />
              <Stat
                label="Total cotizado"
                value={money(quotes.reduce((s, q) => s + Number(q.total || 0), 0))}
              />
            </View>

            <View style={styles.panel}>
              <Field
                label="Buscar"
                value={search}
                onChange={setSearch}
                placeholder="Número o nombre del cliente…"
              />

              {filtered.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.emptyTitle}>No hay cotizaciones</Text>
                  <Text style={styles.muted}>Crea la primera para comenzar.</Text>
                </View>
              ) : (
                filtered.map(q => (
                  <View key={q.id} style={styles.quoteRow}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <Text style={styles.quoteNumber}>{q.numero}</Text>
                      <Text style={styles.quoteClient}>{q.cliente}</Text>
                      <Text style={styles.muted}>{q.fecha}</Text>
                    </View>

                    <Text style={styles.quoteAmount}>{money(q.total)}</Text>

                    <View style={styles.rowActions}>
                      <Button
                        title="Editar"
                        kind="secondary"
                        small
                        onPress={() => editQuote(q)}
                      />

                      <Button
                        title="PDF"
                        kind="secondary"
                        small
                        onPress={() => openPdfMenu(q)}
                      />

                      <Button
                        title={q.pagado ? '✓ Pagado' : 'Pagado'}
                        kind={q.pagado ? 'paid' : 'secondary'}
                        small
                        onPress={() => togglePaid(q)}
                      />

                      <Button
                        title="×"
                        kind="danger"
                        small
                        onPress={() => deleteQuote(q)}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        ) : (
          <>
            <View style={styles.pageHeading}>
              <View>
                <Text style={styles.eyebrow}>ANSO / PRESUPUESTO</Text>
                <Text style={styles.heading}>
                  {quote.id ? 'Editar cotización' : 'Nueva cotización'}
                </Text>
                <Text style={styles.muted}>Completa los datos y agrega los conceptos.</Text>
              </View>

              <Button
                title="← Volver"
                kind="secondary"
                onPress={() => setScreen('list')}
              />
            </View>

            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Datos generales</Text>

              <View style={styles.fieldsGrid}>
                {/* Primera fila: número y fecha con el mismo ancho. */}
                <View style={styles.fieldsRow}>
                  <Field
                    containerStyle={styles.fieldHalf}
                    label="N° de recibo / cotización"
                    value={quote.numero}
                    onChange={v => update('numero', v)}
                  />

                  <DatePickerField
                    containerStyle={styles.fieldHalf}
                    label="Fecha de expedición"
                    value={quote.fecha}
                    onChange={v => update('fecha', v)}
                  />
                </View>

                {/* Cliente ocupa todo el ancho disponible. */}
                <View style={styles.fieldsRow}>
                  <Field
                    containerStyle={styles.fieldFull}
                    label="Cliente"
                    value={quote.cliente}
                    onChange={v => update('cliente', v)}
                  />
                </View>

                {/* Teléfono y RFC quedan alineados en la misma fila. */}
                <View style={styles.fieldsRow}>
                  <Field
                    containerStyle={styles.fieldHalf}
                    label="Teléfono"
                    value={quote.telefono}
                    onChange={v => update('telefono', v)}
                  />

                  <Field
                    containerStyle={styles.fieldHalf}
                    label="RFC"
                    value={quote.rfc}
                    onChange={v => update('rfc', v)}
                  />
                </View>

                {/* Domicilio ocupa una línea completa. */}
                <View style={styles.fieldsRow}>
                  <Field
                    containerStyle={styles.fieldFull}
                    label="Domicilio"
                    value={quote.domicilio}
                    onChange={v => update('domicilio', v)}
                  />
                </View>
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Conceptos y partidas</Text>
                <Button
                  title="+ Agregar concepto"
                  kind="secondary"
                  small
                  onPress={addItem}
                />
              </View>

              <View style={styles.itemsHeader}>
                <Text style={{ flex: 0.7 }}>CANT.</Text>
                <Text style={{ flex: 3 }}>DESCRIPCIÓN</Text>
                <Text style={{ flex: 1.2 }}>P. UNITARIO</Text>
                <Text style={{ flex: 1.2 }}>IMPORTE</Text>
                <Text style={{ width: 28 }} />
              </View>

              {quote.partidas.map((p, i) => (
                <View key={p.id} style={styles.itemRow}>
                  <TextInput
                    value={String(p.cantidad)}
                    onChangeText={v => updateItem(p.id, 'cantidad', v)}
                    keyboardType="decimal-pad"
                    style={[styles.input, styles.qty]}
                  />

                  <TextInput
                    value={p.descripcion}
                    onChangeText={v => updateItem(p.id, 'descripcion', v)}
                    placeholder={`Concepto ${i + 1}`}
                    style={[styles.input, styles.desc]}
                  />

                  <TextInput
                    value={String(p.precio)}
                    onChangeText={v => updateItem(p.id, 'precio', v)}
                    keyboardType="decimal-pad"
                    style={[styles.input, styles.price]}
                  />

                  <Text style={styles.itemAmount}>{money(amount(p))}</Text>

                  <Pressable
                    onPress={() => removeItem(p.id)}
                    style={styles.remove}
                  >
                    <Text style={{ color: WINE, fontWeight: '700' }}>×</Text>
                  </Pressable>
                </View>
              ))}

              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>SUBTOTAL / TOTAL</Text>
                <Text style={styles.totalValue}>{money(subtotal)}</Text>
              </View>

              <Text style={styles.words}>{numberWords(subtotal)}</Text>

              <Field
                label="Condiciones y notas del proyecto"
                value={quote.notas}
                onChange={v => update('notas', v)}
                multiline
              />

              <View style={styles.footerActions}>
                <Button
                  title="Cancelar"
                  kind="secondary"
                  onPress={() => setScreen('list')}
                />

                <Button
                  title="PDF"
                  kind="secondary"
                  onPress={() => openPdfMenu({ ...quote, total: subtotal })}
                />

                <Button
                  title={saving ? 'Guardando…' : 'Guardar cotización'}
                  onPress={saveQuote}
                  disabled={saving}
                />
              </View>
            </View>
          </>
        )}

        <Text style={styles.bottomNote}>
          ANSO · Arquitectura Sustentable · Proyecto y Construcción
        </Text>
      </ScrollView>

      {/* Modal de opciones PDF */}
      <Modal
        transparent
        visible={pdfMenuVisible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closePdfMenu}
      >
        <Pressable style={styles.pdfOverlay} onPress={closePdfMenu}>
          <Pressable style={styles.pdfMenuCard} onPress={event => event.stopPropagation()}>
            <Animated.View style={{ transform: [{ scale: pdfMenuScale }] }}>
              <View style={styles.pdfModalIcon}>
                <Text style={styles.pdfModalIconText}>PDF</Text>
              </View>
              <Text style={styles.pdfModalTitle}>Documento PDF</Text>
              <Text style={styles.pdfModalSubtitle}>
                {pdfMenuQuote?.numero ? `Cotización ${pdfMenuQuote.numero}` : '¿Qué deseas hacer con tu documento?'}
              </Text>

              <Pressable
                style={[styles.pdfOption, styles.pdfOptionPrimary, pdfLoading && styles.pdfOptionDisabled]}
                onPress={downloadSelectedPDF}
                disabled={pdfLoading}
              >
                <Text style={styles.pdfOptionIcon}>↓</Text>
                <View style={styles.pdfOptionCopy}>
                  <Text style={styles.pdfOptionTitle}>Descargar</Text>
                  <Text style={styles.pdfOptionDescription}>Guardar el archivo PDF en tu dispositivo</Text>
                </View>
              </Pressable>

              <Pressable
                style={[styles.pdfOption, pdfLoading && styles.pdfOptionDisabled]}
                onPress={visualizeSelectedPDF}
                disabled={pdfLoading}
              >
                <Text style={styles.pdfOptionIcon}>⌕</Text>
                <View style={styles.pdfOptionCopy}>
                  <Text style={styles.pdfOptionTitle}>Visualizar</Text>
                  <Text style={styles.pdfOptionDescription}>Abrir una vista previa sin descargarlo</Text>
                </View>
              </Pressable>

              {pdfLoading ? (
                <View style={styles.pdfLoadingRow}>
                  <ActivityIndicator color={WINE} size="small" />
                  <Text style={styles.muted}>Preparando documento…</Text>
                </View>
              ) : null}

              <Pressable style={styles.pdfCancel} onPress={closePdfMenu} disabled={pdfLoading}>
                <Text style={styles.pdfCancelText}>Cancelar</Text>
              </Pressable>
            </Animated.View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Visor PDF: iframe nativo del navegador en Expo Web */}
      <Modal
        transparent
        visible={pdfPreviewVisible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closePdfPreview}
      >
        <View style={styles.pdfPreviewOverlay}>
          <Animated.View style={[styles.pdfPreviewCard, { transform: [{ scale: pdfPreviewScale }] }]}>
            <View style={styles.pdfPreviewHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.pdfPreviewTitle}>Vista previa</Text>
                <Text style={styles.pdfPreviewSubtitle} numberOfLines={1}>
                  {pdfPreviewQuote?.numero ? `ANSO-${pdfPreviewQuote.numero}.pdf` : 'Documento PDF'}
                </Text>
              </View>
              <Pressable onPress={closePdfPreview} style={styles.pdfPreviewClose}>
                <Text style={styles.pdfPreviewCloseText}>×</Text>
              </Pressable>
            </View>

            <View style={styles.pdfFrameContainer}>
              {Platform.OS === 'web' && pdfPreviewUrl ? (
                React.createElement('iframe', {
                  src: pdfPreviewUrl,
                  title: 'Vista previa del PDF ANSO',
                  style: { width: '100%', height: '100%', border: 0, backgroundColor: '#525659' }
                })
              ) : (
                <View style={styles.pdfUnsupported}>
                  <Text style={styles.pdfUnsupportedText}>La vista previa integrada está disponible en la versión web.</Text>
                </View>
              )}
            </View>

            <View style={styles.pdfPreviewFooter}>
              <Button title="Cerrar" kind="secondary" onPress={closePdfPreview} />
              <Button title={pdfLoading ? 'Preparando…' : '↓ Descargar PDF'} onPress={downloadPreviewPDF} disabled={pdfLoading} />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

function Brand({ compact = false }) {
  return (
    <View style={styles.brand}>
      <Image
        source={require('./assets/anso-logo.png')}
        style={[styles.logo, compact && styles.logoSmall]}
        resizeMode="contain"
      />
    </View>
  );
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: '#f5f4f3',
    minHeight: '100vh'
  },

  topbar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9e6e4',
    paddingHorizontal: 24,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12
  },

  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },

  userEmail: {
    fontSize: 12,
    color: MUTED
  },

  content: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    padding: 24,
    paddingBottom: 50
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center'
  },

  logo: {
    width: 190,
    height: 140
  },

  logoSmall: {
    width: 132,
    height: 96
  },

  pageHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 22
  },

  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: WINE,
    marginBottom: 5
  },

  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: DARK
  },

  muted: {
    fontSize: 13,
    color: MUTED,
    lineHeight: 19,
    marginTop: 4
  },

  panel: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#ebe8e6',
    marginBottom: 18
  },

  statsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 18,
    flexWrap: 'wrap'
  },

  stat: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ebe8e6',
    borderRadius: 12,
    padding: 16,
    minWidth: 180,
    flexGrow: 1
  },

  statLabel: {
    fontSize: 12,
    color: MUTED
  },

  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: DARK,
    marginTop: 7
  },

  field: {
    flex: 1,
    minWidth: 160,
    marginBottom: 12
  },

  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#625e61',
    marginBottom: 6
  },

  input: {
    borderWidth: 1,
    borderColor: '#dedad8',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 14,
    color: DARK,
    backgroundColor: '#fff',
    minHeight: 40,
    outlineStyle: 'none'
  },

  multiline: {
    minHeight: 76,
    textAlignVertical: 'top'
  },

  fieldsGrid: {
    flexDirection: 'column',
    gap: 2
  },

  fieldsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 12
  },

  fieldHalf: {
    flex: 1,
    minWidth: 220
  },

  fieldFull: {
    flex: 1,
    width: '100%',
    minWidth: '100%'
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DARK,
    marginBottom: 14
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14
  },

  button: {
    backgroundColor: WINE,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },

  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13
  },

  secondaryButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d9d3d1'
  },

  secondaryText: {
    color: DARK
  },

  dangerButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e7c9ca'
  },

  // Botón verde para cotizaciones pagadas.
  paidButton: {
    backgroundColor: '#16A34A',
    borderWidth: 1,
    borderColor: '#15803D'
  },

  paidButtonText: {
    color: '#FFFFFF'
  },

  smallButton: {
    paddingHorizontal: 10,
    paddingVertical: 7
  },

  quoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: '#efedeb',
    paddingVertical: 15,
    flexWrap: 'wrap'
  },

  quoteNumber: {
    fontWeight: '800',
    color: WINE,
    fontSize: 13
  },

  quoteClient: {
    fontWeight: '700',
    color: DARK,
    fontSize: 15,
    marginTop: 3
  },

  quoteAmount: {
    fontWeight: '800',
    fontSize: 14,
    color: DARK,
    minWidth: 110
  },

  rowActions: {
    flexDirection: 'row',
    gap: 7,
    flexWrap: 'wrap'
  },

  empty: {
    alignItems: 'center',
    padding: 36
  },

  emptyTitle: {
    fontWeight: '800',
    fontSize: 16,
    color: DARK
  },

  itemsHeader: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e4e2',
    marginTop: 8
  },

  itemRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#f0eeec'
  },

  qty: {
    flex: 0.7,
    minWidth: 50
  },

  desc: {
    flex: 3,
    minWidth: 130
  },

  price: {
    flex: 1.2,
    minWidth: 80
  },

  itemAmount: {
    flex: 1.2,
    minWidth: 75,
    fontSize: 12,
    fontWeight: '700',
    color: DARK
  },

  remove: {
    width: 28,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center'
  },

  totalBox: {
    marginTop: 18,
    marginLeft: 'auto',
    width: 260,
    maxWidth: '100%',
    backgroundColor: '#f8f5f4',
    borderRadius: 9,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },

  totalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: DARK
  },

  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: WINE
  },

  words: {
    fontSize: 10,
    color: MUTED,
    textAlign: 'right',
    marginTop: 8,
    marginBottom: 16
  },

  footerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 10
  },

  bottomNote: {
    textAlign: 'center',
    fontSize: 10,
    color: '#99949a',
    marginTop: 12
  },

  center: {
    flex: 1,
    minHeight: '100vh',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f4f3',
    padding: 20
  },

  loginCard: {
    backgroundColor: '#fff',
    padding: 28,
    borderRadius: 16,
    width: '100%',
    maxWidth: 430,
    borderWidth: 1,
    borderColor: '#ebe8e6'
  },

  setupCard: {
    backgroundColor: '#fff',
    padding: 28,
    borderRadius: 16,
    width: '100%',
    maxWidth: 500,
    borderWidth: 1,
    borderColor: '#ebe8e6'
  },


  datePickerField: {
    flex: 1,
    minWidth: 160,
    marginBottom: 12,
    position: 'relative',
    zIndex: 20
  },

  datePickerTrigger: {
    minHeight: 58,
    borderWidth: 1,
    borderColor: '#dedad8',
    borderRadius: 10,
    backgroundColor: '#fff',
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },

  datePickerTriggerActive: {
    borderColor: WINE,
    backgroundColor: '#fffdfd'
  },

  datePickerIcon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: '#f8eeee',
    alignItems: 'center',
    justifyContent: 'center'
  },

  datePickerIconText: {
    color: WINE,
    fontSize: 22,
    fontWeight: '800'
  },

  datePickerValue: {
    color: DARK,
    fontSize: 13,
    fontWeight: '700'
  },

  datePickerHint: {
    color: MUTED,
    fontSize: 10,
    marginTop: 3
  },

  datePickerChevron: {
    color: WINE,
    fontSize: 21,
    fontWeight: '700',
    paddingHorizontal: 5
  },



  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15
  },

  calendarMonth: {
    color: DARK,
    fontSize: 17,
    fontWeight: '800'
  },

  calendarYear: {
    color: MUTED,
    fontSize: 11,
    marginTop: 2
  },

  calendarArrow: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#f8eeee',
    alignItems: 'center',
    justifyContent: 'center'
  },

  calendarArrowText: {
    color: WINE,
    fontSize: 25,
    lineHeight: 29
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },

  calendarCell: {
    width: '14.2857%',
    height: 38,
    alignItems: 'center',
    justifyContent: 'center'
  },

  calendarWeekDay: {
    color: MUTED,
    fontSize: 11,
    fontWeight: '800'
  },

  calendarDay: {
    borderRadius: 10
  },

  calendarDaySelected: {
    backgroundColor: WINE
  },

  calendarDayToday: {
    backgroundColor: '#f8eeee',
    borderWidth: 1,
    borderColor: '#e8c9cc'
  },

  calendarDayText: {
    color: DARK,
    fontSize: 12,
    fontWeight: '600'
  },

  calendarDayTextSelected: {
    color: '#fff',
    fontWeight: '800'
  },

  calendarDayTextToday: {
    color: WINE,
    fontWeight: '800'
  },

  calendarFooter: {
    borderTopWidth: 1,
    borderTopColor: '#eee8e6',
    marginTop: 12,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },

  calendarClear: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '600'
  },

  calendarTodayButton: {
    backgroundColor: WINE,
    paddingHorizontal: 17,
    paddingVertical: 8,
    borderRadius: 8
  },

  calendarTodayText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700'
  },

  // Modales de generación y vista previa de PDF.
  pdfOverlay: {
    flex: 1,
    backgroundColor: 'rgba(25, 20, 22, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  pdfMenuCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#eee5e3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 18
  },
  pdfModalIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#f8eeee',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15
  },
  pdfModalIconText: { color: WINE, fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  pdfModalTitle: { color: DARK, fontSize: 21, fontWeight: '800' },
  pdfModalSubtitle: { color: MUTED, fontSize: 12, marginTop: 5, marginBottom: 20 },
  pdfOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e9e4e2',
    backgroundColor: '#fff',
    marginBottom: 10,
    gap: 13
  },
  pdfOptionPrimary: { borderColor: '#ead5d6', backgroundColor: '#fffafa' },
  pdfOptionDisabled: { opacity: 0.5 },
  pdfOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f7eeee',
    color: WINE,
    textAlign: 'center',
    textAlignVertical: 'center',
    lineHeight: 38,
    fontSize: 23,
    fontWeight: '800'
  },
  pdfOptionCopy: { flex: 1 },
  pdfOptionTitle: { color: DARK, fontSize: 14, fontWeight: '800' },
  pdfOptionDescription: { color: MUTED, fontSize: 11, marginTop: 3 },
  pdfLoadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingVertical: 8 },
  pdfCancel: { alignItems: 'center', paddingVertical: 11, marginTop: 2 },
  pdfCancelText: { color: MUTED, fontSize: 13, fontWeight: '700' },
  pdfPreviewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 18, 19, 0.72)',
    padding: 18,
    justifyContent: 'center',
    alignItems: 'center'
  },
  pdfPreviewCard: {
    width: '100%',
    height: '100%',
    maxWidth: 1180,
    maxHeight: 900,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#dedad8'
  },
  pdfPreviewHeader: {
    minHeight: 66,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee9e7',
    gap: 12
  },
  pdfPreviewTitle: { color: DARK, fontSize: 15, fontWeight: '800' },
  pdfPreviewSubtitle: { color: MUTED, fontSize: 11, marginTop: 3 },
  pdfPreviewClose: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f5f2f1', alignItems: 'center', justifyContent: 'center' },
  pdfPreviewCloseText: { color: DARK, fontSize: 25, lineHeight: 28 },
  pdfFrameContainer: { flex: 1, minHeight: 0, backgroundColor: '#525659' },
  pdfUnsupported: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  pdfUnsupportedText: { color: '#fff', textAlign: 'center', fontSize: 13 },
  pdfPreviewFooter: { padding: 12, flexDirection: 'row', justifyContent: 'flex-end', gap: 9, borderTopWidth: 1, borderTopColor: '#eee9e7' },

  calendarOverlay: {
    flex: 1,
    backgroundColor: 'rgba(25, 20, 22, 0.28)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },

  calendarModal: {
    width: 310,
    maxWidth: '100%',
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e9dddd',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24
  },
});
