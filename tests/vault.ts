import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint, getAccount, getMint } from "@solana/spl-token";
import { assert, expect } from "chai";
import type { LiquidityVault } from "../target/types/liquidity_vault";

describe("liquidity_vault — неделя 8: каркас", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.liquidityVault as Program<LiquidityVault>;
  const conn = provider.connection;
  const admin = provider.wallet as anchor.Wallet;
  const alice = Keypair.generate();
  const bob = Keypair.generate();

  let tokenMint: PublicKey;
  let vaultState: PublicKey, vaultTokens: PublicKey, shareMint: PublicKey;
  const pda = (seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, program.programId)[0];
  const card = (user: PublicKey) => pda([Buffer.from("user_card"), vaultState.toBuffer(), user.toBuffer()]);

  before(async () => {
    for (const k of [alice, bob]) {
      const sig = await conn.requestAirdrop(k.publicKey, 2 * LAMPORTS_PER_SOL);
      await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash()) }, "confirmed");
    }
    tokenMint = await createMint(conn, admin.payer, admin.publicKey, null, 6);
    vaultState = pda([Buffer.from("vault"), tokenMint.toBuffer()]);
    vaultTokens = pda([Buffer.from("vault_tokens"), tokenMint.toBuffer()]);
    shareMint = pda([Buffer.from("share_mint"), tokenMint.toBuffer()]);
  });

  it("initialize_vault: создаёт настройки, хранилище и share-токен", async () => {
    await program.methods.initializeVault()
      .accounts({ admin: admin.publicKey, tokenMint, tokenProgram: TOKEN_PROGRAM_ID })
      .rpc();

    const v = await program.account.vaultState.fetch(vaultState);
    assert.ok(v.admin.equals(admin.publicKey));
    assert.ok(v.tokenMint.equals(tokenMint));
    assert.ok(v.vaultTokenAccount.equals(vaultTokens));
    assert.ok(v.shareMint.equals(shareMint));
    assert.equal(v.totalTokens.toNumber(), 0);
    assert.equal(v.totalShares.toNumber(), 0);

    // хранилищем и share-токеном распоряжается PDA vault, а не админ
    const vt = await getAccount(conn, vaultTokens);
    assert.ok(vt.owner.equals(vaultState));
    const sm = await getMint(conn, shareMint);
    assert.ok(sm.mintAuthority!.equals(vaultState));
    assert.equal(sm.decimals, 6);
  });

  it("initialize_vault: второй vault для того же токена — ошибка", async () => {
    try {
      await program.methods.initializeVault()
        .accounts({ admin: admin.publicKey, tokenMint, tokenProgram: TOKEN_PROGRAM_ID }).rpc();
      assert.fail("должно было упасть");
    } catch (e: any) {
      expect(String(e)).to.not.include("должно было упасть"); // аккаунт уже существует → транзакция отклонена
    }
  });

  it("create_user_card: у каждого пользователя своя карточка", async () => {
    for (const u of [alice, bob]) {
      await program.methods.createUserCard()
        .accounts({ user: u.publicKey, vaultState }).signers([u]).rpc();
      const c = await program.account.userCard.fetch(card(u.publicKey));
      assert.ok(c.owner.equals(u.publicKey));
      assert.ok(c.vault.equals(vaultState));
      assert.equal(c.deposited.toNumber(), 0);
      assert.equal(c.shares.toNumber(), 0);
    }
    assert.notEqual(card(alice.publicKey).toBase58(), card(bob.publicKey).toBase58());
  });

  it("create_user_card: вторая карточка того же пользователя — ошибка", async () => {
    try {
      await program.methods.createUserCard()
        .accounts({ user: alice.publicKey, vaultState }).signers([alice]).rpc();
      assert.fail("должно было упасть");
    } catch (e: any) {
      expect(String(e)).to.not.include("должно было упасть"); // аккаунт уже существует → транзакция отклонена
    }
  });
});
