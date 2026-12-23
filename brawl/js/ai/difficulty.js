/* CPU 난이도 1~5 (스펙 §10.3).
 *   reaction  상대를 몇 프레임 늦게 보는가
 *   aim       상대 위치를 잘못 보는 정도 (m)
 *   recover   무대 밖에서 제때 복귀할 확률
 *   aggression 사거리 안에서 공격을 고를 확률
 *   attackGap 공격 사이 최소 간격 (프레임) */

export const DIFFICULTY = {
  1: { reaction: 30, aim: 1.0, recover: 0.4, aggression: 0.3, attackGap: 45 },
  2: { reaction: 20, aim: 0.7, recover: 0.6, aggression: 0.45, attackGap: 32 },
  3: { reaction: 14, aim: 0.4, recover: 0.8, aggression: 0.6, attackGap: 22 },
  4: { reaction: 9, aim: 0.2, recover: 0.95, aggression: 0.75, attackGap: 14 },
  5: { reaction: 6, aim: 0.1, recover: 1, aggression: 0.85, attackGap: 8 },
};
