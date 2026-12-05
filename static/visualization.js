// Visualização Geométrica 2D para Subespaços

// Paleta dos vetores — tons terrosos e contidos, usada no canvas e na legenda HTML (#viz-legend).
const VECTOR_COLORS = [
    '#b3372a', // tijolo
    '#1e5c3f', // verde-quadro
    '#8a6d1b', // ocre
    '#2f4b7c', // azul-ardósia
    '#7a4a21', // marrom
    '#5c5c5c', // grafite
];

// Algarismos subscritos para os rótulos dos vetores (v₁, v₂, …).
const SUBSCRIPTS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
function vectorLabel(n) {
    return 'v' + String(n).split('').map(d => SUBSCRIPTS[Number(d)] || d).join('');
}

// Último resultado verificado (para re-renderizar no resize / troca de tema).
let lastVizState = null;
// Zoom da visualização: só altera a escala de desenho (1 = 100%).
let vizZoom = 1;
const VIZ_ZOOM_MIN = 0.5;
const VIZ_ZOOM_MAX = 3;

// Cores do desenho conforme o tema atual (claro/escuro).
function vizColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return isLight ? {
        bg: '#fbf9f3',
        grid: '#e3dcc9',
        gridMinor: '#efeadd',
        axis: '#1c1a17',
        tickText: '#6b6558',
        axisLabel: '#1c1a17',
        originText: '#8a8271',
        pillBg: 'rgba(251, 249, 243, 0.96)',
        coordText: '#6b6558',
        legendBg: 'rgba(251, 249, 243, 0.95)',
        legendBorder: '#d8d2c4',
        successText: '#2e7d4f',
        dangerText: '#b3372a'
    } : {
        bg: '#1a1812',
        grid: '#2e2a1e',
        gridMinor: '#221f18',
        axis: '#e8e4d8',
        tickText: '#a39d8a',
        axisLabel: '#e8e4d8',
        originText: '#8a8471',
        pillBg: 'rgba(29, 27, 21, 0.95)',
        coordText: '#a39d8a',
        legendBg: 'rgba(29, 27, 21, 0.92)',
        legendBorder: '#3a362b',
        successText: '#6fae86',
        dangerText: '#d4785f'
    };
}

// Re-renderiza com o último resultado verificado (resize, zoom, troca de tema).
function rerenderVisualization() {
    if (!lastVizState) return;
    if (typeof currentDimension === 'undefined' || currentDimension !== 2) return;
    if (document.getElementById('visualization').style.display === 'none') return;
    visualizeSubspace(lastVizState.vectors, lastVizState.isSubspace, lastVizState.constraint);
}

function clearVizState() {
    lastVizState = null;
    vizZoom = 1;
    updateVizZoomLabel();
    const legend = document.getElementById('viz-legend');
    if (legend) legend.innerHTML = '';
}

function vizZoomIn() {
    vizZoom = Math.min(VIZ_ZOOM_MAX, vizZoom * 1.25);
    updateVizZoomLabel();
    rerenderVisualization();
}

function vizZoomOut() {
    vizZoom = Math.max(VIZ_ZOOM_MIN, vizZoom / 1.25);
    updateVizZoomLabel();
    rerenderVisualization();
}

function vizZoomReset() {
    vizZoom = 1;
    updateVizZoomLabel();
    rerenderVisualization();
}

function updateVizZoomLabel() {
    const label = document.getElementById('viz-zoom-label');
    if (label) label.textContent = `Zoom ${Math.round(vizZoom * 100)}%`;
}

// Legenda HTML abaixo do canvas, com as mesmas cores do canvas.
function updateVizLegend(vectors) {
    const legend = document.getElementById('viz-legend');
    if (!legend) return;
    legend.innerHTML = '';
    vectors.forEach((vector, index) => {
        if (!vector || vector.length < 2) return;
        const item = document.createElement('span');
        item.className = 'viz-legend-item';
        const dot = document.createElement('span');
        dot.className = 'viz-legend-dot';
        dot.style.backgroundColor = VECTOR_COLORS[index % VECTOR_COLORS.length];
        dot.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = `${vectorLabel(index + 1)} (${vector[0].toFixed(1)}, ${vector[1].toFixed(1)})`;
        item.appendChild(dot);
        item.appendChild(text);
        legend.appendChild(item);
    });
}

// Polyfill for roundRect (Safari < 16, older browsers)
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        if (typeof r === 'number') r = [r, r, r, r];
        const [tl, tr, br, bl] = r;
        this.moveTo(x + tl, y);
        this.lineTo(x + w - tr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + tr);
        this.lineTo(x + w, y + h - br);
        this.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
        this.lineTo(x + bl, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - bl);
        this.lineTo(x, y + tl);
        this.quadraticCurveTo(x, y, x + tl, y);
        this.closePath();
        return this;
    };
}

function visualizeSubspace(vectors, isSubspace, constraint) {
    if (typeof currentDimension === 'undefined' || currentDimension !== 2) {
        document.getElementById('visualization').style.display = 'none';
        return;
    }
    
    const vizDiv = document.getElementById('visualization');
    vizDiv.style.display = 'block';

    // Guarda o último resultado verificado para re-renderizar no resize.
    lastVizState = {
        vectors: vectors.map(v => Array.from(v)),
        isSubspace: isSubspace,
        constraint: constraint
    };
    
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    // Tamanho lógico (CSS) × devicePixelRatio: nítido em telas retina.
    // resizeCanvas() já ajustou canvas.width/height para pixels de dispositivo;
    // sem ele (primeira renderização), clientWidth/clientHeight dão o tamanho CSS.
    const width = canvas.clientWidth || canvas.width || 600;
    const height = canvas.clientHeight || canvas.height || 500;
    const dpr = (canvas.width && width) ? canvas.width / width : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = vizColors();
    
    ctx.clearRect(0, 0, width, height);
    
    // Background — conforme o tema
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, width, height);
    
    const scale = Math.min(40, Math.floor(Math.min(width, height) / 16)) * vizZoom;
    const originX = width / 2;
    const originY = height / 2;
    
    drawGrid(ctx, width, height, originX, originY, scale);
    drawAxes(ctx, width, height, originX, originY, scale);
    
    if (constraint && constraint.trim() !== '') {
        drawConstraint(ctx, constraint, originX, originY, scale, width, height, isSubspace);
    }
    
    vectors.forEach((vector, index) => {
        drawVector(ctx, vector, originX, originY, scale, index, isSubspace);
    });
    
    drawLegend(ctx, vectors, isSubspace, width);
    updateVizLegend(vectors);
    updateVizInfo(vectors, isSubspace, constraint);
}

function drawGrid(ctx, width, height, originX, originY, scale) {
    const colors = vizColors();
    // Grade milimetrada: linhas menores bem sutis, linhas principais um pouco mais visíveis.
    const minor = scale / 2;
    ctx.strokeStyle = colors.gridMinor;
    ctx.lineWidth = 1;
    for (let x = originX % minor; x < width; x += minor) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = originY % minor; y < height; y += minor) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }

    ctx.strokeStyle = colors.grid;
    
    for (let x = originX % scale; x < width; x += scale) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    
    for (let y = originY % scale; y < height; y += scale) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }
}

function drawAxes(ctx, width, height, originX, originY, scale) {
    const colors = vizColors();
    // Axes
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.5;
    
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(width, originY);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, height);
    ctx.stroke();
    
    // Tick marks and labels
    ctx.fillStyle = colors.tickText;
    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    
    const maxTicks = Math.floor(width / scale / 2);
    for (let i = -maxTicks; i <= maxTicks; i++) {
        if (i === 0) continue;
        const x = originX + i * scale;
        if (x > 10 && x < width - 10) {
            ctx.beginPath();
            ctx.moveTo(x, originY - 3);
            ctx.lineTo(x, originY + 3);
            ctx.stroke();
            ctx.fillText(String(i), x, originY + 6);
        }
    }
    
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const maxTicksY = Math.floor(height / scale / 2);
    for (let i = -maxTicksY; i <= maxTicksY; i++) {
        if (i === 0) continue;
        const y = originY - i * scale;
        if (y > 10 && y < height - 10) {
            ctx.beginPath();
            ctx.moveTo(originX - 3, y);
            ctx.lineTo(originX + 3, y);
            ctx.stroke();
            ctx.fillText(String(i), originX - 8, y);
        }
    }
    
    // Axis labels
    ctx.fillStyle = colors.axisLabel;
    ctx.font = 'italic 600 14px Fraunces, Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('x', width - 18, originY - 8);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y', originX + 8, 8);
    
    // Origin
    ctx.fillStyle = colors.originText;
    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('O', originX - 6, originY + 4);
}

function drawConstraint(ctx, constraint, originX, originY, scale, width, height, isSubspace) {
    constraint = constraint.toLowerCase().trim();
    
    const colors = vizColors();
    const goodColor = colors.successText + '8c';
    const badColor = colors.dangerText + '73';
    ctx.strokeStyle = isSubspace ? goodColor : badColor;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 4]);
    
    try {
        if (constraint.includes('y') || constraint.includes('x')) {
            if (constraint.includes('=')) {
                ctx.beginPath();
                let firstPoint = true;
                
                for (let screenX = 0; screenX < width; screenX += 2) {
                    const x = (screenX - originX) / scale;
                    let y = null;
                    
                    if (constraint.match(/y\s*=\s*(-?\d*\.?\d*)\s*\*?\s*x/)) {
                        const match = constraint.match(/y\s*=\s*(-?\d*\.?\d*)\s*\*?\s*x/);
                        const m = parseFloat(match[1]) || 1;
                        y = m * x;
                    } else if (constraint.match(/y\s*=\s*x\s*\+\s*(-?\d+\.?\d*)/)) {
                        const match = constraint.match(/y\s*=\s*x\s*\+\s*(-?\d+\.?\d*)/);
                        const b = parseFloat(match[1]);
                        y = x + b;
                    } else if (constraint.match(/x\s*\+\s*y\s*=\s*(-?\d+\.?\d*)/)) {
                        const match = constraint.match(/x\s*\+\s*y\s*=\s*(-?\d+\.?\d*)/);
                        const c = parseFloat(match[1]);
                        y = c - x;
                    } else if (constraint.includes('y = 0')) {
                        y = 0;
                    } else if (constraint.includes('x = 0')) {
                        ctx.moveTo(originX, 0);
                        ctx.lineTo(originX, height);
                        ctx.stroke();
                        ctx.setLineDash([]);
                        return;
                    }
                    
                    if (y !== null && !isNaN(y)) {
                        const screenY = originY - y * scale;
                        if (screenY >= -50 && screenY <= height + 50) {
                            if (firstPoint) {
                                ctx.moveTo(screenX, screenY);
                                firstPoint = false;
                            } else {
                                ctx.lineTo(screenX, screenY);
                            }
                        }
                    }
                }
                
                ctx.stroke();
            }
        }
    } catch (e) {
        console.log('Could not parse constraint for visualization:', e);
    }
    
    ctx.setLineDash([]);
}

function drawVector(ctx, vector, originX, originY, scale, index, isSubspace) {
    if (vector.length < 2) return;
    
    const x = vector[0];
    const y = vector[1];
    const endX = originX + x * scale;
    const endY = originY - y * scale;
    
    const colors = VECTOR_COLORS;
    const color = colors[index % colors.length];

    // Vector line (sem brilho/sombra)
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Arrowhead (filled)
    const angle = Math.atan2(originY - endY, endX - originX);
    const arrowLength = 12;
    const arrowAngle = Math.PI / 7;
    
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(
        endX - arrowLength * Math.cos(angle - arrowAngle),
        endY + arrowLength * Math.sin(angle - arrowAngle)
    );
    ctx.lineTo(
        endX - arrowLength * Math.cos(angle + arrowAngle),
        endY + arrowLength * Math.sin(angle + arrowAngle)
    );
    ctx.closePath();
    ctx.fill();
    
    // Point at tip
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(endX, endY, 4, 0, 2 * Math.PI);
    ctx.fill();
    
    // Label with background — clamp to canvas bounds
    const labelText = vectorLabel(index + 1);
    const coordText = `(${x.toFixed(1)}, ${y.toFixed(1)})`;

    ctx.font = '600 12px "IBM Plex Mono", ui-monospace, monospace';
    const labelWidth = Math.max(ctx.measureText(labelText).width, ctx.measureText(coordText).width) + 12;
    
    // Tamanho lógico (CSS), não pixels de dispositivo (retina).
    const canvasW = ctx.canvas.clientWidth || ctx.canvas.width;
    const canvasH = ctx.canvas.clientHeight || ctx.canvas.height;
    let labelX = endX + 12;
    let labelY = endY - 20;
    
    // Keep label inside canvas
    const pillH = 34;
    if (labelX + labelWidth + 4 > canvasW) labelX = endX - labelWidth - 16;
    if (labelY - 4 < 0) labelY = 6;
    if (labelY + pillH > canvasH) labelY = canvasH - pillH - 4;
    
    // Background do rótulo — retângulo simples, conforme o tema
    ctx.fillStyle = vizColors().pillBg;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(labelX - 4, labelY - 4, labelWidth + 4, pillH, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = '600 12px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(labelText, labelX + 2, labelY);

    ctx.fillStyle = vizColors().coordText;
    ctx.font = '11px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(coordText, labelX + 2, labelY + 16);
}

function drawLegend(ctx, vectors, isSubspace, width) {
    const legendX = 12;
    const legendY = 12;
    const lineHeight = 18;
    const padding = 10;
    const legendH = padding * 2 + lineHeight;
    const legendW = 200;
    
    const colors = vizColors();
    ctx.fillStyle = colors.legendBg;
    ctx.strokeStyle = colors.legendBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(legendX, legendY, legendW, legendH, 2);
    ctx.fill();
    ctx.stroke();
    
    const statusColor = isSubspace ? colors.successText : colors.dangerText;
    const statusText = isSubspace ? '✓ É subespaço' : '✗ Não é subespaço';

    ctx.fillStyle = statusColor;
    ctx.font = '600 12px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(statusText, legendX + padding, legendY + padding + lineHeight / 2);
}

function updateVizInfo(vectors, isSubspace, constraint) {
    const infoDiv = document.getElementById('viz-info');
    infoDiv.innerHTML = '';
    
    const parts = [];
    
    const vectorInfo = document.createElement('span');
    vectorInfo.textContent = `${vectors.length} vetor${vectors.length !== 1 ? 'es' : ''} plotado${vectors.length !== 1 ? 's' : ''}`;
    parts.push(vectorInfo);
    
    if (constraint && constraint.trim() !== '') {
        const sep1 = document.createTextNode('  •  ');
        parts.push(sep1);
        const constraintInfo = document.createElement('span');
        constraintInfo.textContent = `Restrição: ${constraint}`;
        constraintInfo.style.fontFamily = "'IBM Plex Mono', ui-monospace, monospace";
        constraintInfo.style.fontSize = '0.9em';
        parts.push(constraintInfo);
    }
    
    const sep2 = document.createTextNode('  •  ');
    parts.push(sep2);
    
    const resultSpan = document.createElement('span');
    resultSpan.style.fontWeight = '600';
    resultSpan.style.color = isSubspace ? vizColors().successText : vizColors().dangerText;
    resultSpan.textContent = isSubspace ? '✓ Subespaço válido' : '✗ Não é subespaço';
    parts.push(resultSpan);
    
    parts.forEach(p => infoDiv.appendChild(p));
}
