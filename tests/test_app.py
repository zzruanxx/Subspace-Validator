"""
Testes de funcionalidade para a API Flask (app.py).
"""

import sys
import os
import json
import pytest

# Ensure the backend package is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from app import app as flask_app


@pytest.fixture
def client():
    flask_app.config['TESTING'] = True
    with flask_app.test_client() as client:
        yield client


# ===========================================================================
# /api/health
# ===========================================================================

class TestHealthEndpoint:
    def test_returns_200(self, client):
        response = client.get('/api/health')
        assert response.status_code == 200

    def test_returns_ok_status(self, client):
        data = client.get('/api/health').get_json()
        assert data['status'] == 'ok'

    def test_response_is_json(self, client):
        response = client.get('/api/health')
        assert response.content_type == 'application/json'


# ===========================================================================
# /api/random-example
# ===========================================================================

class TestRandomExampleEndpoint:
    def test_returns_200(self, client):
        response = client.get('/api/random-example')
        assert response.status_code == 200

    def test_default_dimension_2(self, client):
        data = client.get('/api/random-example').get_json()
        assert data['dimension'] == 2

    def test_dimension_3_query_param(self, client):
        data = client.get('/api/random-example?dimension=3').get_json()
        assert data['dimension'] == 3

    def test_response_has_required_keys(self, client):
        data = client.get('/api/random-example').get_json()
        for key in ('name', 'dimension', 'constraint', 'vectors'):
            assert key in data

    def test_vectors_match_dimension(self, client):
        data = client.get('/api/random-example?dimension=2').get_json()
        for v in data['vectors']:
            assert len(v) == 2

    def test_invalid_dimension_returns_400(self, client):
        response = client.get('/api/random-example?dimension=abc')
        assert response.status_code == 400


# ===========================================================================
# /api/verify — valid subspace
# ===========================================================================

class TestVerifyEndpointValidSubspace:
    def _payload(self):
        return {
            "dimension": 2,
            "vectors": [[0, 0], [1, 2], [2, 4], [-1, -2]],
            "constraint": "y = 2*x"
        }

    def test_returns_200(self, client):
        response = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        )
        assert response.status_code == 200

    def test_is_subspace_true(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert data['is_subspace'] is True

    def test_response_has_steps(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert len(data['steps']) == 3

    def test_response_contains_constraint(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert data['constraint'] == "y = 2*x"

    def test_dimension_matches_request(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert data['dimension'] == 2

    def test_num_vectors_matches_request(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert data['num_vectors'] == 4


# ===========================================================================
# /api/verify — non-subspace
# ===========================================================================

class TestVerifyEndpointNotSubspace:
    def _payload(self):
        return {
            "dimension": 2,
            "vectors": [[0, 1], [1, 2], [2, 3]],
            "constraint": "y = x + 1"
        }

    def test_is_subspace_false(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert data['is_subspace'] is False

    def test_summary_indicates_failure(self, client):
        data = client.post(
            '/api/verify',
            data=json.dumps(self._payload()),
            content_type='application/json'
        ).get_json()
        assert "NÃO" in data['summary']


# ===========================================================================
# /api/verify — 3-D subspace
# ===========================================================================

class TestVerifyEndpoint3D:
    def test_3d_subspace_plane_through_origin(self, client):
        payload = {
            "dimension": 3,
            "vectors": [[1, -1, 0], [1, 0, -1], [0, 1, -1], [0, 0, 0]],
            "constraint": "x + y + z = 0"
        }
        data = client.post(
            '/api/verify',
            data=json.dumps(payload),
            content_type='application/json'
        ).get_json()
        assert data['is_subspace'] is True

    def test_3d_not_subspace_plane_not_through_origin(self, client):
        payload = {
            "dimension": 3,
            "vectors": [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
            "constraint": "x + y + z = 1"
        }
        data = client.post(
            '/api/verify',
            data=json.dumps(payload),
            content_type='application/json'
        ).get_json()
        assert data['is_subspace'] is False


# ===========================================================================
# /api/verify — edge cases
# ===========================================================================

class TestVerifyEndpointEdgeCases:
    def test_no_constraint_field(self, client):
        payload = {"dimension": 2, "vectors": [[0, 0], [1, 1]]}
        response = client.post(
            '/api/verify',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200

    def test_empty_vectors_list(self, client):
        payload = {"dimension": 2, "vectors": []}
        response = client.post(
            '/api/verify',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200
        data = response.get_json()
        assert data['num_vectors'] == 0

    def test_vectors_as_strings(self, client):
        payload = {
            "dimension": 2,
            "vectors": ["0,0", "1,2"],
            "constraint": ""
        }
        response = client.post(
            '/api/verify',
            data=json.dumps(payload),
            content_type='application/json'
        )
        assert response.status_code == 200

    def test_missing_body_returns_400(self, client):
        response = client.post(
            '/api/verify',
            data="",
            content_type='application/json'
        )
        assert response.status_code == 400


# ===========================================================================
# /api/verify — validação de entrada (regressão: entrada inválida não pode
# virar "erro interno" nem 200 com NaN)
# ===========================================================================

class TestVerifyEndpointValidation:
    @pytest.mark.parametrize("payload", [
        {"dimension": 2, "vectors": [[1, 2, 3], [0, 0, 0]]},   # vetor maior
        {"dimension": 3, "vectors": [[1, 2], [0, 0]]},          # vetor menor
        {"dimension": "2", "vectors": [[0, 0], [1, 1]]},        # dimension str
        {"dimension": 0, "vectors": [[], []]},                  # dimension 0
        {"dimension": -1, "vectors": [[0], [1]]},               # negativa
        {"dimension": True, "vectors": [[0], [1]]},             # bool
        {"dimension": 10 ** 9, "vectors": []},                  # alocação gigante
        {"dimension": 2, "vectors": "abc"},                     # vectors não-lista
        {"dimension": 2, "vectors": [["a", 1], [0, 0]]},        # não numérico
        {"dimension": 2, "vectors": [[True, None], [0, 0]]},    # bool/None -> NaN
        {"dimension": 2, "vectors": [[0, 0]], "constraint": 42},  # constraint não-str
    ])
    def test_invalid_input_returns_400_with_message(self, client, payload):
        response = client.post('/api/verify', json=payload)
        assert response.status_code == 400
        assert 'interno' not in response.get_json()['error']

    def test_non_json_body_returns_400(self, client):
        response = client.post(
            '/api/verify', data='x', content_type='text/plain')
        assert response.status_code == 400

    def test_constraint_undefined_for_vector_is_not_internal_error(self, client):
        # x/y com y=0 é indefinido: o vetor não satisfaz a restrição,
        # a verificação responde 200 em vez de quebrar.
        payload = {
            "dimension": 2,
            "vectors": [[1, 0], [0, 0]],
            "constraint": "x/y = 0",
        }
        response = client.post('/api/verify', json=payload)
        assert response.status_code == 200
        assert response.get_json()['is_subspace'] is False
