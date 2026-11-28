# Неделя 8 — каркас Liquidity Vault

Сквозной проект курса Solana Builders: **Liquidity Vault** — программа на Anchor, которая принимает токены пользователей в общий «котёл» и выдаёт взамен share-токены (долю).

## В devnet

| | |
|---|---|
| Программа | [`12FLqpW7…`](https://explorer.solana.com/address/BcLsoNotWG4fGDxi9p2tPFYT7evB1FZVKjCWpTfyaBbQ?cluster=devnet) |
| Тестовый токен | [`9Lrm9JMw…`](https://explorer.solana.com/address/HYGzvrSYpaF6SCBG6ENbGSDTC84oXq4jfKp9LUaL1zr3?cluster=devnet) |
| VaultState | [`5LmK6nZt…`](https://explorer.solana.com/address/3SAvDBvYPM7eiGbmsFfhGuUxJcCkTURnHeNDnkLJDFwS?cluster=devnet) |
| Хранилище токенов | [`3PQJrV9C…`](https://explorer.solana.com/address/6aR32EQ3C2KjVsrwyuNa21yUtpRKisDoFbs3MdbbbTUk?cluster=devnet) |
| Share-токен | [`FaSPS7fL…`](https://explorer.solana.com/address/4jSsKFmTYXueiQEGdbCmLXk6m3EgxjNjdvj96aAiJJ3E?cluster=devnet) |
| Карточка пользователя | [`31tW29Px…`](https://explorer.solana.com/address/DctTaaxfSd7T9MrimRjP1CAhCWq3KvQCMZ2Zjn3hZcUB?cluster=devnet) |
| Транзакция `initialize_vault` | [tx](https://explorer.solana.com/tx/2PKRHnSkdyduYgk5cH3qNEHRa3JJ2gg6DUu23mYfm1gNompbGU62uiXtxgE7nT4XLT6jZdLHQBZyL7T4dc7VM4UQ?cluster=devnet) |
| Транзакция `create_user_card` | [tx](https://explorer.solana.com/tx/5CNDwiRGNRvKEgtAEBeAXGxis6afiFv6k29uJ1oGs2HG2kvCDsDp9D2iqzxFNxEGsYnVUqEAq88Xv99S1UuzqYiJ?cluster=devnet) |

## Что сделано

- `initialize_vault` один раз создаёт `VaultState`, хранилище токенов и share-токен.
- `create_user_card` создаёт карточку пользователя. Вторая карточка для того же пользователя невозможна: адрес по тем же seeds уже занят.

## Схема аккаунтов

```
                 ┌──────────────────────────────┐
  admin ───────► │ VaultState  PDA ["vault", mint] │  admin, token_mint, total_tokens, total_shares
                 └──────┬───────────────┬──────────┘
          authority     │               │   mint authority
                        ▼               ▼
   vault_token_account PDA          share_mint PDA
   ["vault_tokens", mint]           ["share_mint", mint]
   (здесь лежат токены)             (квитанции-доли, 6 знаков)

  user ───────► UserCard PDA ["user_card", vault_state, user]   deposited, shares
```

| Аккаунт | Seeds | Владелец / authority | Что хранит |
|---|---|---|---|
| `VaultState` | `["vault", token_mint]` | программа | admin, токен, адреса хранилища и share-токена, `total_tokens`, `total_shares` |
| `vault_token_account` | `["vault_tokens", token_mint]` | PDA `VaultState` | внесённые токены |
| `share_mint` | `["share_mint", token_mint]` | PDA `VaultState` | share-токен (выпускает только программа) |
| `UserCard` | `["user_card", vault_state, user]` | программа | сколько пользователь внёс и сколько у него shares |

Хранилищем и share-токеном распоряжается PDA, у которого нет приватного ключа. Поэтому ни админ, ни кто-то другой не может забрать токены или напечатать shares в обход программы. Адрес карточки вычисляется из адреса пользователя, так что её всегда можно найти без списка всех пользователей.

## Запуск

```bash
npm install
anchor build
npm test                       # 4 тестов на локальном валидаторе
anchor deploy --provider.cluster devnet
ANCHOR_PROVIDER_URL=https://api.devnet.solana.com ANCHOR_WALLET=~/.config/solana/id.json npm run devnet
```

`npm run devnet` создаёт тестовый токен, проходит весь сценарий недели и печатает ссылки на Explorer.

Файлы ключей (`*-keypair.json`, `id.json`) в репозиторий не попадают: они в `.gitignore`.
