// Verificador de Subespaços - JavaScript Frontend

const API_BASE = window.location.origin;
let currentDimension = 2;
let vectorCount = 0;

// Toast notification system
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'alert');
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    initTheme();
    initConstraintChips();
    updateDimension();
    addVector();
    addVector();
    showResultsEmptyState();

    // Enter verifica; Ctrl+Enter (ou Cmd+Enter) também verifica, a partir da restrição.
    const constraintInput = document.getElementById('constraint');
    if (constraintInput) {
        constraintInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
                e.preventDefault();
                verifySubspace();
            }
        });
        constraintInput.addEventListener('input', updateConstraintChips);
    }
});

// ---------- Tema claro/escuro ----------
// O tema inicial já foi aplicado pelo script inline do <head> (sem flash).
// Aqui só sincronizamos o botão e deixamos a troca persistente.
function initTheme() {
    updateThemeToggle();
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
        localStorage.setItem('subspace-validator-theme', theme);
    } catch (e) {
        // localStorage indisponível (ex.: modo privado): o tema vale só na sessão.
    }
    updateThemeToggle();
    // O canvas usa cores do tema: redesenha com o último resultado, se houver.
    if (typeof rerenderVisualization === 'function') rerenderVisualization();
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    applyTheme(current === 'light' ? 'dark' : 'light');
}

function updateThemeToggle() {
    const btn = document.getElementById('btn-theme-toggle');
    if (!btn) return;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    // O rótulo indica a ação (ir para o outro tema).
    const label = btn.querySelector('.theme-label');
    if (label) label.textContent = isLight ? 'Quadro-negro' : 'Papel';
}

// Algarismos subscritos para os rótulos dos vetores (v₁, v₂, …).
const SUBSCRIPTS = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
function vectorLabel(n) {
    return 'v' + String(n).split('').map(d => SUBSCRIPTS[Number(d)] || d).join('');
}

// ---------- Estado vazio dos resultados ----------
function showResultsEmptyState() {
    const resultsDiv = document.getElementById('results');
    const emptyDiv = document.getElementById('results-empty');
    const summaryDiv = document.getElementById('summary');
    const stepsContainer = document.querySelector('#results .steps-container');
    const copyBtn = document.getElementById('btn-copy-result');
    if (resultsDiv) resultsDiv.style.display = 'block';
    if (emptyDiv) emptyDiv.style.display = 'block';
    if (summaryDiv) summaryDiv.style.display = 'none';
    if (stepsContainer) stepsContainer.style.display = 'none';
    if (copyBtn) copyBtn.style.display = 'none';
}

function hideResultsEmptyState() {
    const emptyDiv = document.getElementById('results-empty');
    const summaryDiv = document.getElementById('summary');
    const stepsContainer = document.querySelector('#results .steps-container');
    if (emptyDiv) emptyDiv.style.display = 'none';
    if (summaryDiv) summaryDiv.style.display = 'block';
    if (stepsContainer) stepsContainer.style.display = 'block';
}

// ---------- Chips de restrição de exemplo ----------
function initConstraintChips() {
    document.querySelectorAll('.constraint-chips .chip').forEach(chip => {
        chip.addEventListener('click', function() {
            // Só preenche o campo; não dispara verificação.
            document.getElementById('constraint').value = chip.getAttribute('data-constraint');
            updateConstraintChips();
            document.getElementById('constraint').focus();
        });
    });
}

// Mostra só os chips adequados à dimensão atual.
function updateConstraintChips() {
    const current = document.getElementById('constraint') ? document.getElementById('constraint').value.trim() : '';
    document.querySelectorAll('.constraint-chips .chip').forEach(chip => {
        const dims = (chip.getAttribute('data-dimensions') || '').split(',').map(s => parseInt(s.trim(), 10));
        chip.style.display = dims.includes(currentDimension) ? '' : 'none';
        chip.classList.toggle('active', current !== '' && chip.getAttribute('data-constraint') === current);
    });
}

// ---------- Copiar resultado ----------
async function copyResults() {
    const summaryDiv = document.getElementById('summary');
    const summaryText = summaryDiv ? summaryDiv.textContent.trim() : '';
    if (!summaryText) {
        showToast('Nenhum resultado para copiar ainda.', 'error');
        return;
    }
    const lines = [summaryText, ''];
    document.querySelectorAll('#steps .step').forEach(step => {
        const title = step.querySelector('.step-title');
        const result = step.querySelector('.step-result');
        const explanation = step.querySelector('.step-explanation');
        lines.push(`${title ? title.textContent.trim() : ''} — ${result ? result.textContent.trim() : ''}`);
        if (explanation) lines.push(explanation.textContent.trim());
        lines.push('');
    });
    const text = lines.join('\n').trim();
    try {
        await navigator.clipboard.writeText(text);
        showToast('Resultado copiado.', 'success');
    } catch (e) {
        // Fallback para navegadores/contextos sem Clipboard API.
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('Resultado copiado.', 'success');
        } catch (err) {
            showToast('Não foi possível copiar o resultado.', 'error');
        }
        textarea.remove();
    }
}

// Destaca campos de vetor vazios/inválidos sem mudar o envio
// (getVectors() continua usando parseFloat(...) || 0).
function markInvalidVectorInputs() {
    let invalidCount = 0;
    document.querySelectorAll('#vectors-container .vector-input input[type="number"]').forEach(input => {
        const raw = input.value.trim();
        const invalid = raw === '' || Number.isNaN(parseFloat(raw));
        input.classList.toggle('input-invalid', invalid);
        if (invalid) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
        if (invalid) invalidCount++;
    });
    return invalidCount;
}

// Update dimension and vector inputs
function updateDimension() {
    const dimensionSelect = document.getElementById('dimension');
    currentDimension = parseInt(dimensionSelect.value);
    
    const container = document.getElementById('vectors-container');
    const existingVectors = Array.from(container.querySelectorAll('.vector-input'));
    
    // Save existing values
    const values = existingVectors.map(v => {
        const inputs = v.querySelectorAll('input[type="number"]');
        return Array.from(inputs).map(inp => inp.value);
    });
    
    container.innerHTML = '';
    vectorCount = 0;
    
    if (values.length > 0) {
        values.forEach(val => addVector(val));
    }
    updateConstraintChips();
}

// Add vector input fields
function addVector(values = null) {
    vectorCount++;
    const container = document.getElementById('vectors-container');
    const vectorDiv = document.createElement('div');
    vectorDiv.className = 'vector-input';
    
    // Vector label
    const label = document.createElement('span');
    label.className = 'vector-label';
    label.textContent = vectorLabel(vectorCount);
    vectorDiv.appendChild(label);
    
    // Create input fields for each dimension
    const varNames = ['x', 'y', 'z', 'w'];
    for (let i = 0; i < currentDimension; i++) {
        const input = document.createElement('input');
        input.type = 'number';
        input.step = '0.1';
        input.placeholder = varNames[i] || `d${i+1}`;
        input.setAttribute('aria-label', `Componente ${varNames[i] || i+1} do vetor ${vectorCount}`);
        input.value = values && values[i] !== undefined ? values[i] : '';
        input.addEventListener('input', function() {
            // Ao corrigir o valor, remove o destaque de inválido.
            input.classList.remove('input-invalid');
            input.removeAttribute('aria-invalid');
        });
        input.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                verifySubspace();
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                verifySubspace();
            }
        });
        vectorDiv.appendChild(input);
    }
    
    // Remove button
    const removeBtn = document.createElement('button');
    removeBtn.textContent = '×';
    removeBtn.title = 'Remover vetor';
    removeBtn.setAttribute('aria-label', `Remover vetor ${vectorCount}`);
    removeBtn.onclick = () => {
        vectorDiv.style.animation = 'fadeOutVector 0.25s ease forwards';
        setTimeout(() => {
            vectorDiv.remove();
            renumberVectors();
        }, 250);
    };
    vectorDiv.appendChild(removeBtn);
    
    container.appendChild(vectorDiv);
}

// Renumber vector labels after deletion
function renumberVectors() {
    const labels = document.querySelectorAll('#vectors-container .vector-label');
    vectorCount = labels.length;
    labels.forEach((lbl, i) => {
        lbl.textContent = vectorLabel(i + 1);
    });
}

// Get vectors from input fields
function getVectors() {
    const container = document.getElementById('vectors-container');
    const vectorDivs = container.querySelectorAll('.vector-input');
    const vectors = [];
    
    vectorDivs.forEach(div => {
        const inputs = div.querySelectorAll('input[type="number"]');
        const vector = Array.from(inputs).map(inp => parseFloat(inp.value) || 0);
        vectors.push(vector);
    });
    
    return vectors;
}

// Show skeleton loading
function showLoading() {
    const resultsDiv = document.getElementById('results');
    resultsDiv.style.display = 'block';
    hideResultsEmptyState();
    const copyBtn = document.getElementById('btn-copy-result');
    if (copyBtn) copyBtn.style.display = 'none';
    
    const summaryDiv = document.getElementById('summary');
    summaryDiv.className = 'summary';
    summaryDiv.innerHTML = '';
    const spinner = document.createElement('div');
    spinner.className = 'loading-spinner';
    const spinText = document.createElement('span');
    spinText.textContent = 'Analisando propriedades do subespaço...';
    spinner.appendChild(spinText);
    summaryDiv.appendChild(spinner);
    
    const stepsDiv = document.getElementById('steps');
    stepsDiv.innerHTML = '';
    for (let i = 0; i < 3; i++) {
        const sk = document.createElement('div');
        sk.className = 'skeleton skeleton-block';
        stepsDiv.appendChild(sk);
    }
}

// Verify if the set is a subspace
async function verifySubspace() {
    const vectors = getVectors();
    const constraint = document.getElementById('constraint').value.trim();
    
    if (vectors.length === 0) {
        showToast('Adicione pelo menos um vetor.', 'error');
        return;
    }

    // Validação inline leve: destaca campos vazios/inválidos em vermelho.
    // O envio não muda: getVectors() continua tratando-os como 0 (parseFloat || 0).
    const invalidCount = markInvalidVectorInputs();
    if (invalidCount > 0) {
        showToast(`Atenção: ${invalidCount} campo(s) vazio(s) ou inválido(s) — serão tratados como 0.`, 'error');
    }
    
    // Disable button and show loading text
    const btn = document.getElementById('btn-verify');
    btn.disabled = true;
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<span class="btn-spinner"></span> Verificando…';
    
    showLoading();
    
    // Scroll to results
    setTimeout(() => {
        document.getElementById('results').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
    
    try {
        const response = await fetch(`${API_BASE}/api/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                dimension: currentDimension,
                vectors: vectors,
                constraint: constraint
            })
        });
        
        if (!response.ok) throw new Error('Erro na verificação');
        
        const result = await response.json();
        displayResults(result);
        
        if (currentDimension === 2) {
            resizeCanvas();
            visualizeSubspace(vectors, result.is_subspace, constraint);
            setTimeout(() => {
                document.getElementById('visualization').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 300);
        } else {
            document.getElementById('visualization').style.display = 'none';
        }
        
        showToast(
            result.is_subspace ? 'É um subespaço.' : 'Não é um subespaço.',
            result.is_subspace ? 'success' : 'error'
        );
        
    } catch (error) {
        console.error('Error:', error);
        const summaryDiv = document.getElementById('summary');
        summaryDiv.className = 'summary failure';
        summaryDiv.textContent = '';
        const errorPara = document.createElement('p');
        errorPara.textContent = `Erro: ${error.message}`;
        summaryDiv.appendChild(errorPara);
        document.getElementById('steps').innerHTML = '';
        showToast('Erro ao verificar subespaço', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
    }
}

// Display verification results
function displayResults(result) {
    const resultsDiv = document.getElementById('results');
    resultsDiv.style.display = 'block';
    hideResultsEmptyState();
    const copyBtn = document.getElementById('btn-copy-result');
    if (copyBtn) copyBtn.style.display = 'inline-flex';
    
    // Summary
    const summaryDiv = document.getElementById('summary');
    summaryDiv.className = `summary ${result.is_subspace ? 'success' : 'failure'}`;
    summaryDiv.textContent = result.summary;
    
    // Steps
    const stepsDiv = document.getElementById('steps');
    stepsDiv.innerHTML = '';
    
    result.steps.forEach((step, index) => {
        const stepDiv = document.createElement('div');
        stepDiv.className = 'step';
        if (step.result === true) stepDiv.classList.add('step-success');
        else if (step.result === false) stepDiv.classList.add('step-failure');
        else stepDiv.classList.add('step-warning');
        stepDiv.style.animationDelay = `${index * 0.1}s`;
        
        // Header
        const headerDiv = document.createElement('div');
        headerDiv.className = 'step-header';
        
        const titleSpan = document.createElement('span');
        titleSpan.className = 'step-title';
        titleSpan.textContent = `${index + 1}. ${step.property}`;
        
        const resultSpan = document.createElement('span');
        resultSpan.className = 'step-result';
        if (step.result === true) {
            resultSpan.classList.add('success');
            resultSpan.textContent = '✓ Satisfeito';
        } else if (step.result === false) {
            resultSpan.classList.add('failure');
            resultSpan.textContent = '✗ Não Satisfeito';
        } else {
            resultSpan.classList.add('warning');
            resultSpan.textContent = 'Indeterminado';
        }
        
        headerDiv.appendChild(titleSpan);
        headerDiv.appendChild(resultSpan);
        
        // Explanation
        const explanationDiv = document.createElement('div');
        explanationDiv.className = 'step-explanation';
        explanationDiv.textContent = step.explanation;
        
        stepDiv.appendChild(headerDiv);
        stepDiv.appendChild(explanationDiv);
        
        // Details
        if (step.details && step.details.length > 0) {
            const detailsDiv = document.createElement('div');
            detailsDiv.className = 'step-details';
            
            const detailsTitle = document.createElement('strong');
            detailsTitle.textContent = 'Detalhes dos testes';
            detailsDiv.appendChild(detailsTitle);
            
            step.details.slice(0, 5).forEach(detail => {
                const itemDiv = document.createElement('div');
                itemDiv.className = 'detail-item';
                
                const exprSpan = document.createElement('span');
                const badgeSpan = document.createElement('span');
                badgeSpan.className = `detail-badge ${detail.in_set ? 'in-set' : 'not-in-set'}`;
                badgeSpan.textContent = detail.in_set ? '✓ no conjunto' : '✗ fora';
                
                if (detail.v1 && detail.v2) {
                    exprSpan.textContent = `${formatVector(detail.v1)} + ${formatVector(detail.v2)} = ${formatVector(detail.sum)}`;
                } else if (detail.vector && detail.scalar !== undefined) {
                    exprSpan.textContent = `${detail.scalar} × ${formatVector(detail.vector)} = ${formatVector(detail.result)}`;
                }
                
                itemDiv.appendChild(exprSpan);
                itemDiv.appendChild(badgeSpan);
                detailsDiv.appendChild(itemDiv);
            });
            
            stepDiv.appendChild(detailsDiv);
        }
        
        stepsDiv.appendChild(stepDiv);
    });
}

// Format vector for display
function formatVector(vector) {
    if (!Array.isArray(vector)) return '';
    return `(${vector.map(v => v.toFixed(2)).join(', ')})`;
}

// Load random example
async function loadRandomExample() {
    const btn = document.getElementById('btn-example');
    btn.disabled = true;
    
    try {
        const response = await fetch(`${API_BASE}/api/random-example?dimension=${currentDimension}`);
        if (!response.ok) throw new Error('Erro ao carregar exemplo');
        
        const example = await response.json();
        
        document.getElementById('dimension').value = example.dimension;
        currentDimension = example.dimension;
        document.getElementById('constraint').value = example.constraint || '';
        updateConstraintChips();
        
        const container = document.getElementById('vectors-container');
        container.innerHTML = '';
        vectorCount = 0;
        
        example.vectors.forEach(vector => addVector(vector));
        
        showToast(`Exemplo carregado: ${example.name || 'Aleatório'}`, 'info');
        
        setTimeout(() => verifySubspace(), 400);
        
    } catch (error) {
        console.error('Error:', error);
        showToast('Erro ao carregar exemplo', 'error');
    } finally {
        btn.disabled = false;
    }
}

// Clear all inputs
function clearAll() {
    document.getElementById('constraint').value = '';
    const container = document.getElementById('vectors-container');
    container.innerHTML = '';
    vectorCount = 0;
    addVector();
    addVector();
    
    document.getElementById('results').style.display = 'block';
    document.getElementById('visualization').style.display = 'none';
    if (typeof clearVizState === 'function') clearVizState();
    updateConstraintChips();
    showResultsEmptyState();
    
    showToast('Campos limpos', 'info');
}

// Responsive canvas resizing (nítido em telas retina via devicePixelRatio).
// O canvas recebe o tamanho em pixels de dispositivo (largura CSS × DPR)
// e o tamanho CSS via style, sem distorcer a proporção 600×500.
function resizeCanvas() {
    const canvas = document.getElementById('canvas');
    const container = document.getElementById('visualization');
    if (!container || container.style.display === 'none') return;
    
    const dpr = window.devicePixelRatio || 1;
    const maxWidth = container.clientWidth - 58; // padding
    const baseWidth = 600;
    const baseHeight = 500;
    
    const cssWidth = Math.max(280, Math.min(baseWidth, maxWidth));
    const cssHeight = Math.round(cssWidth * (baseHeight / baseWidth));
    canvas.style.width = cssWidth + 'px';
    canvas.style.height = cssHeight + 'px';
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
}

let _resizeTimer = null;
window.addEventListener('resize', () => {
    if (document.getElementById('visualization').style.display === 'none') return;
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(() => {
        resizeCanvas();
        // Re-renderiza de verdade com o último resultado verificado.
        if (typeof rerenderVisualization === 'function') rerenderVisualization();
    }, 150);
});
