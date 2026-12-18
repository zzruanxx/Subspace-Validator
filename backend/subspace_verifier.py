"""
Verificador de Subespaços - Backend Python
Verifica se um conjunto é um subespaço de ℝⁿ
"""

import numpy as np
from typing import List, Dict, Tuple, Any
import re
import ast
import operator


class SubspaceVerifier:
    """Classe para verificar propriedades de subespaço vetorial"""
    
    def __init__(self, dimension: int):
        """
        Inicializa o verificador
        
        Args:
            dimension: Dimensão do espaço ℝⁿ
        """
        self.dimension = dimension
        self.steps = []
        
    def parse_vector(self, vector_str: str) -> np.ndarray:
        """
        Parse string de vetor para numpy array
        
        Args:
            vector_str: String representando vetor (ex: "1,2,3" ou "[1,2,3]")
            
        Returns:
            numpy array do vetor
        """
        # Remove brackets and spaces
        vector_str = vector_str.strip().replace('[', '').replace(']', '')
        # Split by comma
        components = [float(x.strip()) for x in vector_str.split(',')]
        return np.array(components)
    
    def check_zero_vector(self, vectors: List[np.ndarray]) -> Tuple[bool, str]:
        """
        Verifica se o vetor zero está no conjunto
        
        Args:
            vectors: Lista de vetores do conjunto
            
        Returns:
            Tuple (resultado, explicação)
        """
        zero = np.zeros(self.dimension)
        contains_zero = any(np.allclose(v, zero) for v in vectors)
        
        explanation = "✓ O vetor zero (0) está no conjunto" if contains_zero else \
                     "✗ O vetor zero (0) NÃO está no conjunto"
        
        self.steps.append({
            'property': 'Vetor Zero',
            'result': bool(contains_zero),
            'explanation': explanation
        })
        
        return contains_zero, explanation
    
    def check_closure_addition(self, vectors: List[np.ndarray], 
                               constraint_func=None) -> Tuple[bool, str]:
        """
        Verifica se o conjunto é fechado sob adição
        
        Args:
            vectors: Lista de vetores do conjunto
            constraint_func: Função que verifica se um vetor satisfaz as restrições
            
        Returns:
            Tuple (resultado, explicação)
        """
        if len(vectors) < 2:
            explanation = "⚠ Conjunto muito pequeno para verificar fechamento sob adição"
            self.steps.append({
                'property': 'Fechamento sob Adição',
                'result': None,
                'explanation': explanation
            })
            return None, explanation
        
        # Test some pairs
        tested_pairs = []
        all_closed = True
        
        for i in range(min(len(vectors), 3)):
            for j in range(i+1, min(len(vectors), 3)):
                v1, v2 = vectors[i], vectors[j]
                sum_vector = v1 + v2
                
                # Check if sum is in the set
                if constraint_func:
                    in_set = constraint_func(sum_vector)
                else:
                    in_set = any(np.allclose(sum_vector, v) for v in vectors)
                
                tested_pairs.append({
                    'v1': v1.tolist(),
                    'v2': v2.tolist(),
                    'sum': sum_vector.tolist(),
                    'in_set': bool(in_set)
                })
                
                if not in_set:
                    all_closed = False
        
        if all_closed:
            explanation = f"✓ Fechado sob adição: testados {len(tested_pairs)} pares"
        else:
            explanation = f"✗ NÃO fechado sob adição: encontrado contra-exemplo"
        
        self.steps.append({
            'property': 'Fechamento sob Adição',
            'result': bool(all_closed),
            'explanation': explanation,
            'details': tested_pairs
        })
        
        return all_closed, explanation
    
    def check_closure_scalar(self, vectors: List[np.ndarray], 
                            constraint_func=None) -> Tuple[bool, str]:
        """
        Verifica se o conjunto é fechado sob multiplicação escalar
        
        Args:
            vectors: Lista de vetores do conjunto
            constraint_func: Função que verifica se um vetor satisfaz as restrições
            
        Returns:
            Tuple (resultado, explicação)
        """
        if len(vectors) == 0:
            explanation = "⚠ Conjunto vazio"
            self.steps.append({
                'property': 'Fechamento sob Multiplicação Escalar',
                'result': None,
                'explanation': explanation
            })
            return None, explanation
        
        # Test some scalars
        scalars = [0, 1, -1, 2, 0.5, -2]
        tested = []
        all_closed = True
        
        for scalar in scalars[:4]:  # Test first 4 scalars
            for i in range(min(len(vectors), 2)):  # Test first 2 vectors
                v = vectors[i]
                scaled = scalar * v
                
                # Check if scaled vector is in the set
                if constraint_func:
                    in_set = constraint_func(scaled)
                else:
                    in_set = any(np.allclose(scaled, vec) for vec in vectors)
                
                tested.append({
                    'vector': v.tolist(),
                    'scalar': scalar,
                    'result': scaled.tolist(),
                    'in_set': bool(in_set)
                })
                
                if not in_set:
                    all_closed = False
        
        if all_closed:
            explanation = f"✓ Fechado sob multiplicação escalar: testados {len(tested)} casos"
        else:
            explanation = f"✗ NÃO fechado sob multiplicação escalar: encontrado contra-exemplo"
        
        self.steps.append({
            'property': 'Fechamento sob Multiplicação Escalar',
            'result': bool(all_closed),
            'explanation': explanation,
            'details': tested
        })
        
        return all_closed, explanation
    
    def verify_subspace(self, vectors: List[np.ndarray], 
                       constraint_func=None) -> Dict[str, Any]:
        """
        Verifica se o conjunto é um subespaço
        
        Args:
            vectors: Lista de vetores do conjunto
            constraint_func: Função opcional que verifica se um vetor satisfaz as restrições
            
        Returns:
            Dicionário com resultado e passos da verificação
        """
        self.steps = []
        
        # Check three properties
        has_zero, zero_msg = self.check_zero_vector(vectors)
        closed_add, add_msg = self.check_closure_addition(vectors, constraint_func)
        closed_scalar, scalar_msg = self.check_closure_scalar(vectors, constraint_func)
        
        # Determine if it's a subspace
        is_subspace = has_zero and closed_add and closed_scalar
        
        return {
            'is_subspace': bool(is_subspace),
            'dimension': self.dimension,
            'num_vectors': len(vectors),
            'steps': self.steps,
            'summary': self._generate_summary(is_subspace)
        }
    
    def _generate_summary(self, is_subspace: bool) -> str:
        """Gera resumo da verificação"""
        if is_subspace:
            return "✓ O conjunto É um subespaço de ℝⁿ (satisfaz todas as propriedades)"
        else:
            return "✗ O conjunto NÃO é um subespaço de ℝⁿ (falha em pelo menos uma propriedade)"


_BINOPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.Mod: operator.mod,
}
_UNARYOPS = {ast.UAdd: operator.pos, ast.USub: operator.neg}


def _validate_expression(node, allowed_names):
    """Rejeita qualquer nó fora da lista branca (sem eval)."""
    if isinstance(node, ast.Expression):
        _validate_expression(node.body, allowed_names)
    elif isinstance(node, ast.Constant):
        if not isinstance(node.value, (int, float)) or isinstance(node.value, bool):
            raise ValueError("Restrição inválida: apenas números são permitidos")
    elif isinstance(node, ast.Name):
        if node.id not in allowed_names:
            raise ValueError(f"Restrição inválida: variável desconhecida '{node.id}'")
    elif isinstance(node, ast.BinOp) and type(node.op) in _BINOPS:
        _validate_expression(node.left, allowed_names)
        _validate_expression(node.right, allowed_names)
    elif isinstance(node, ast.UnaryOp) and type(node.op) in _UNARYOPS:
        _validate_expression(node.operand, allowed_names)
    else:
        raise ValueError(
            f"Restrição inválida: expressão não permitida ({type(node).__name__})")


def _evaluate_expression(node, variables):
    """Avalia uma expressão já validada por _validate_expression."""
    if isinstance(node, ast.Expression):
        return _evaluate_expression(node.body, variables)
    if isinstance(node, ast.Constant):
        return float(node.value)
    if isinstance(node, ast.Name):
        return float(variables[node.id])
    if isinstance(node, ast.BinOp):
        return _BINOPS[type(node.op)](
            _evaluate_expression(node.left, variables),
            _evaluate_expression(node.right, variables))
    # UnaryOp (único caso restante após a validação)
    return _UNARYOPS[type(node.op)](_evaluate_expression(node.operand, variables))


def create_constraint_function(constraint_str: str, dimension: int):
    """
    Cria função de restrição a partir de string

    Args:
        constraint_str: String descrevendo a restrição (ex: "x + y = 0")
        dimension: Dimensão do espaço

    Returns:
        Função que verifica se um vetor satisfaz a restrição,
        ou None se não houver restrição / dimensão fora de 1..4

    Raises:
        ValueError: se a restrição contiver algo fora da lista branca
            (números, variáveis x/y/z/w e + - * / ** % com parênteses)
    """
    if not constraint_str or constraint_str.strip() == "":
        return None

    var_names = ['x', 'y', 'z', 'w']
    if dimension not in (1, 2, 3, 4):
        return None

    parts = constraint_str.strip().lower().split('=')
    if len(parts) > 2:
        raise ValueError("Restrição inválida: use no máximo um sinal de '='")

    allowed = set(var_names[:dimension])
    try:
        left = ast.parse(parts[0].strip(), mode='eval')
        right = ast.parse(parts[1].strip(), mode='eval') if len(parts) == 2 else None
    except SyntaxError as exc:
        raise ValueError(f"Restrição inválida: {exc.msg}") from exc
    _validate_expression(left, allowed)
    if right is not None:
        _validate_expression(right, allowed)

    def check_constraint(v):
        variables = {var_names[i]: v[i] for i in range(dimension)}
        try:
            left_val = _evaluate_expression(left, variables)
            right_val = _evaluate_expression(right, variables) if right is not None else 0.0
        except (ZeroDivisionError, OverflowError):
            # Restrição indefinida neste vetor (ex.: x/y com y=0, potência
            # fora do alcance de float): o vetor não satisfaz a restrição,
            # em vez de derrubar a verificação inteira com exceção.
            return False
        return abs(left_val - right_val) < 1e-10

    return check_constraint

def generate_random_example(dimension: int = 2) -> Dict[str, Any]:
    """
    Gera exemplo aleatório de conjunto
    
    Args:
        dimension: Dimensão do espaço
        
    Returns:
        Dicionário com vetores e restrições
    """
    import random
    
    example_types = [
        {
            'name': 'Subespaço - Plano passando pela origem',
            'dimension': 3,
            'constraint': 'x + y + z = 0',
            'vectors': [
                [1, -1, 0],
                [1, 0, -1],
                [0, 1, -1],
                [0, 0, 0]
            ]
        },
        {
            'name': 'Não-subespaço - Plano não passando pela origem',
            'dimension': 3,
            'constraint': 'x + y + z = 1',
            'vectors': [
                [1, 0, 0],
                [0, 1, 0],
                [0, 0, 1],
                [0.5, 0.5, 0]
            ]
        },
        {
            'name': 'Subespaço - Reta pela origem',
            'dimension': 2,
            'constraint': 'y = 2*x',
            'vectors': [
                [0, 0],
                [1, 2],
                [2, 4],
                [-1, -2]
            ]
        },
        {
            'name': 'Não-subespaço - Reta não passando pela origem',
            'dimension': 2,
            'constraint': 'y = x + 1',
            'vectors': [
                [0, 1],
                [1, 2],
                [2, 3],
                [-1, 0]
            ]
        },
        {
            'name': 'Subespaço - Eixo X',
            'dimension': 2,
            'constraint': 'y = 0',
            'vectors': [
                [0, 0],
                [1, 0],
                [2, 0],
                [-3, 0]
            ]
        }
    ]
    
    example = random.choice(example_types)
    
    # Match dimension if specified
    filtered = [ex for ex in example_types if ex['dimension'] == dimension]
    if filtered:
        example = random.choice(filtered)
    
    return example
