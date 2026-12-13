# STATUS

| Etapa | Gate | Situação | Data |
|---|---|---|---|
| E0 Fundação e contratos | G0 | ✅ | 2026-12-13 |
| E1 Domínio | G1 | ✅ | 2026-12-13 |
| E2 Persistência e auth | G2 | ✅ | 2026-12-13 |
| E3 API | G3 | ✅ | 2026-12-13 |
| E4 UI | G4 | ⏳ | |
| E5 MVP | G5 | ⏳ | |
| E6 Método 3C | G6 | ⏳ | |
| E7 Performance Book | G7 | ⏳ | |
| E8 Deploy | G8 | ⏳ | |

## Tarefas
| ID | Onda | Status | Agente/branch | Critérios ✅/total | PENDs |
|---|---|---|---|---|---|
| T0.1 | 0A | INTEGRADA | task/T0.1 | 6/6 | |
| T0.2 | 0B | INTEGRADA | task/T0.2 | 3/3 | |
| T0.3 | 0B | INTEGRADA | task/T0.3 | 5/5 | |
| T0.4 | 0B | INTEGRADA | task/T0.4 | 3/3 | |
| T0.5 | 0B | INTEGRADA | task/T0.5 | 3/3 | |
| T0.6 | 0B | INTEGRADA | task/T0.6 | 4/4 | |
| T0.7 | 0B | INTEGRADA | task/T0.7 | 2/2 | |
| T1.1 | 1A | INTEGRADA | task/T1.1 | 6/6 | |
| T1.2 | 1A | INTEGRADA | task/T1.2 | 6/6 | |
| T1.3 | 1A | INTEGRADA | task/T1.3 | 6/6 | |
| T1.4 | 1A | INTEGRADA | task/T1.4 | 7/7 | |
| T1.5 | 1A | INTEGRADA | task/T1.5 | 4/4 | |
| T1.6 | 1A | INTEGRADA | task/T1.6 | 6/6 | |
| T2.1 | 2A | INTEGRADA | task/T2.1 | 4/4 | |
| T2.2 | 2B | INTEGRADA | task/T2.2 | 5/5 | |
| T2.3 | 2B | INTEGRADA | task/T2.3 | 4/4 | |
| T2.4 | 2A | INTEGRADA | task/T2.4 | 4/4 | |
| T2.5 | 2C | INTEGRADA | task/T2.5 | 4/4 | |
| T3.1 | 3A | INTEGRADA | task/T3.1 | 5/5 | |
| T3.2 | 3A | INTEGRADA | task/T3.2 | 3/3 | |
| T3.3 | 3A | INTEGRADA | task/T3.3 | 2/2 | |
| T3.4 | 3A | INTEGRADA | task/T3.4 | 4/4 | |
| T3.5 | 3A | INTEGRADA | task/T3.5 | 3/3 | |
| T3.6 | 3B | INTEGRADA | task/T3.6 | 5/5 | |
| T3.7 | 3B | INTEGRADA | task/T3.7 | 2/2 | |
| T4.1 | 4A | INTEGRADA | task/T4.1 | 3/3 |  |
| T4.2 | 4B | INTEGRADA | task/T4.2 | 3/4 | AC-4.2-c falhou na integração |
| T4.3 | 4B | INTEGRADA | task/T4.3 | 4/4 |  |
| T4.4 | 4B | INTEGRADA | task/T4.4 | 4/4 |  |
| T4.5 | 4B | INTEGRADA | task/T4.5 | 4/4 |  |
| T4.6 | 4B | INTEGRADA | task/T4.6 | 3/3 |  |
| T4.7 | 4C | PENDENTE | | 0/2 | |
| T4.8 | 4C | PENDENTE | | 0/3 | |
| T5.1 | 5A | PENDENTE | | 0/1 | |
| T5.2 | 5A | PENDENTE | | 0/2 | |
| T5.3 | 5A | PENDENTE | | 0/3 | |
| T5.4 | 5A | PENDENTE | | 0/2 | |
| T6.1 | 6A | PENDENTE | | 0/3 | |
| T6.2 | 6A | PENDENTE | | 0/2 | |
| T6.3 | 6A | PENDENTE | | 0/2 | |
| T6.4 | 6A | PENDENTE | | 0/2 | |
| T6.5 | 6A | PENDENTE | | 0/2 | |
| T7.1 | 7A | PENDENTE | | 0/2 | |
| T7.2 | 7A | PENDENTE | | 0/2 | |
| T8.1 | 8A | PENDENTE | | 0/2 | |
| T8.2 | 8A | PENDENTE | | 0/2 | |

## Onde parou (2026-12-13)
- G0 a G3 aprovados. Etapa 4: T4.1 a T4.6 integradas; gate parcial REPROVADO (33 E2E passam, 1 falha).
- Próximos passos: 1) investigar `tests/e2e/kanban.spec.ts:74` (AC-4.2-c): `E2E_PORT=3100 pnpm test:e2e tests/e2e/kanban.spec.ts`;
  2) T4.7 (empresas) e T4.8 (time); 3) gate G4; 4) T5.1 a T5.4 (na T5.3: limite de login e checagem de Origin); 5) gate G5.
