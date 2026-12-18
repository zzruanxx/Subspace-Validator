"""
Flask API para o Verificador de Subespaços
"""

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import math

import numpy as np
from subspace_verifier import SubspaceVerifier, create_constraint_function, generate_random_example
import os


from flask.json.provider import DefaultJSONProvider


# Custom JSON provider to handle numpy types
class NumpyJSONProvider(DefaultJSONProvider):
    def default(self, obj):
        if isinstance(obj, np.integer):
            return int(obj)
        if isinstance(obj, np.floating):
            return float(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        if isinstance(obj, np.bool_):
            return bool(obj)
        return super().default(obj)


app = Flask(__name__, static_folder='../static', static_url_path='/static')
app.json = NumpyJSONProvider(app)
CORS(app)


@app.route('/')
def index():
    """Serve the main HTML page"""
    return send_from_directory('../', 'index.html')


def _erro_validacao(mensagem):
    """Resposta 400 para entrada inválida do cliente (não é erro interno)."""
    return jsonify({'error': mensagem, 'message': mensagem}), 400


def _parse_vetor(v_data, dimension, indice):
    """Converte um vetor (lista ou string "1,2") validando tipo e tamanho.

    Levanta ValueError com mensagem para o cliente quando a entrada é
    inválida: componente não numérico/booleano/não finito ou número de
    componentes diferente da dimensão declarada.
    """
    if isinstance(v_data, str):
        v_str = v_data.strip().replace('[', '').replace(']', '')
        try:
            componentes = [float(x.strip()) for x in v_str.split(',') if x.strip()]
        except ValueError:
            raise ValueError(
                f"Vetor {indice}: componentes devem ser números") from None
    elif isinstance(v_data, list):
        componentes = []
        for componente in v_data:
            # bool é subclasse de int e None viraria NaN no numpy: rejeitar.
            if isinstance(componente, bool) or not isinstance(componente, (int, float)):
                raise ValueError(
                    f"Vetor {indice}: componentes devem ser números")
            componentes.append(float(componente))
    else:
        raise ValueError(
            f"Vetor {indice}: deve ser uma lista de números ou string \"1,2\"")

    if len(componentes) != dimension:
        raise ValueError(
            f"Vetor {indice}: esperado {dimension} componente(s) "
            f"para ℝ^{dimension}, recebido {len(componentes)}")
    if not all(math.isfinite(c) for c in componentes):
        raise ValueError(f"Vetor {indice}: componentes devem ser finitos")
    return np.array(componentes, dtype=float)


@app.route('/api/verify', methods=['POST'])
def verify_subspace():
    """
    Endpoint para verificar se um conjunto é subespaço

    Expected JSON:
    {
        "dimension": 2,
        "vectors": [[1,2], [3,4], [0,0]],
        "constraint": "x + y = 0"  // optional
    }
    """
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _erro_validacao('Corpo da requisição deve ser um objeto JSON')

    # A interface e o parser de restrições (x/y/z/w) suportam ℝ¹ a ℝ⁴.
    # Sem validar, dimension gigante alocava np.zeros(dimension) e
    # dimension 0/string/negativa quebrava dentro do verificador.
    dimension = data.get('dimension', 2)
    if isinstance(dimension, bool) or not isinstance(dimension, int) \
            or not 1 <= dimension <= 4:
        return _erro_validacao('Dimensão deve ser um inteiro entre 1 e 4')

    vectors_data = data.get('vectors', [])
    if not isinstance(vectors_data, list):
        return _erro_validacao('Campo "vectors" deve ser uma lista de vetores')

    constraint_str = data.get('constraint', '')
    if not isinstance(constraint_str, str):
        return _erro_validacao('Campo "constraint" deve ser uma string')

    try:
        vectors = [
            _parse_vetor(v_data, dimension, indice)
            for indice, v_data in enumerate(vectors_data, start=1)
        ]
        constraint_func = create_constraint_function(constraint_str, dimension)
    except ValueError as e:
        return _erro_validacao(str(e))

    try:
        verifier = SubspaceVerifier(dimension)
        result = verifier.verify_subspace(vectors, constraint_func)
    except Exception as e:
        # Log error for debugging but don't expose stack trace to client
        app.logger.error(f"Error in verify_subspace: {e}", exc_info=True)
        return jsonify({
            'error': 'Erro interno ao processar requisição',
            'message': 'Erro ao verificar subespaço'
        }), 500

    result['constraint'] = constraint_str
    return jsonify(result)


@app.route('/api/random-example', methods=['GET'])
def random_example():
    """
    Endpoint para gerar exemplo aleatório
    
    Query params:
        dimension: dimensão do espaço (default: 2)
    """
    try:
        dimension = int(request.args.get('dimension', 2))
        example = generate_random_example(dimension)
        return jsonify(example)
    except Exception as e:
        # Log error for debugging but don't expose stack trace to client
        app.logger.error(f"Error in random_example: {e}", exc_info=True)
        return jsonify({
            'error': 'Erro interno ao processar requisição',
            'message': 'Erro ao gerar exemplo'
        }), 400


@app.route('/api/health', methods=['GET'])
def health():
    """Health check endpoint"""
    return jsonify({'status': 'ok', 'message': 'Verificador de Subespaços API'})


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    # Debug mode should only be enabled in development
    debug_mode = os.environ.get('FLASK_DEBUG', 'False').lower() == 'true'
    app.run(host='0.0.0.0', port=port, debug=debug_mode)
