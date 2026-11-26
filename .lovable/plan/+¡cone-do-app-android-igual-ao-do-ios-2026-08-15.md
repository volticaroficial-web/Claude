# Ícone do app Android igual ao do iOS

## O que foi verificado

- O ícone do iOS é gerado no Codemagic por `scripts/inject-ios-icons.sh`, que usa **`public/icon-1024.png`** como fonte única. Essa é, portanto, a referência oficial. Nada do iOS será tocado.
- O Android **não** usa essa mesma fonte: `scripts/inject-android-icons.sh` usa `public/icon-48/72/96/144/192.png` (PNGs legados) e `public/icon-foreground.png`. Comparando as imagens, esses arquivos têm arte com enquadramento/margens diferentes do `icon-1024.png` do iOS.
- Em todo aparelho Android 8+ (ou seja, praticamente todos, incluindo o Xiaomi Note 10) o launcher mostra **apenas** o adaptive icon: `mipmap-anydpi-v26/ic_launcher.xml` = fundo branco + `ic_launcher_foreground.png`. Os PNGs legados `ic_launcher.png` não aparecem.
- O verificador atual (`scripts/verify-aab-icons.py`) compara dentro do .aab **só os PNGs legados** contra `public/icon-*.png`, e do foreground só checa "não está vazio". Ou seja: o build pode passar na verificação enquanto o que o usuário realmente vê (o foreground) continua com a arte antiga/desalinhada. Isso explica builds "verdes" com ícone aparentemente inalterado.

## O que será feito

1. **Fonte única**: `public/icon-1024.png` (a mesma do iOS) passa a gerar todos os ícones Android. Os demais PNGs Android são regerados a partir dela, e não mais mantidos à mão.
2. **Adaptive icon correto**: o foreground é gerado com a arte do iOS centralizada e dimensionada para ocupar o máximo possível dentro da zona segura (66 de 108 dp), sobre canvas transparente, em todas as densidades (mdpi→xxxhdpi). Fundo branco sólido, igual ao do iOS.
3. **Legacy + Play Store**: `ic_launcher.png` / `ic_launcher_round.png` por densidade e `play-store-icon.png` (512) regerados da mesma fonte.
4. **Limpeza anti-ícone-fantasma**: remoção de qualquer `ic_launcher*.webp/xml/jpg` e `mipmap-anydpi-v33`/monochrome remanescentes do template do Capacitor, que têm prioridade sobre os PNGs e são a causa clássica de "o ícone não mudou".
5. **Verificação real no .aab**: `verify-aab-icons.py` passa a comparar também **o foreground de cada densidade** contra o esperado (pixel a pixel) e a validar o XML do adaptive icon e a cor de fundo. Se qualquer coisa divergir, o build falha antes de publicar.

## Laudo antes do build

Antes de rodar o Codemagic, será gerada e mostrada aqui uma imagem de laudo com o resultado final do Android:

```text
[iOS 1024 (referência)] [Android adaptive - máscara círculo]
[máscara squircle]      [máscara quadrado arredondado]
[48px real]  [72px real]  [96px real]  [Play Store 512]
```

Assim você confirma visualmente que o Android ficou idêntico ao iOS antes de gastar um build.

## Detalhes técnicos

- Arquivos alterados: `scripts/inject-android-icons.sh`, `scripts/verify-aab-icons.py`, `public/icon-48|72|96|144|192.png`, `public/icon-foreground.png`, `public/play-store-icon.png`.
- Não alterados: `scripts/inject-ios-icons.sh`, `public/icon-1024.png`, `ios-native/*`, workflow iOS do `codemagic.yaml`.
- Nenhuma mudança de código do app (React/Capacitor) — apenas assets e scripts de build.
- Observação: mesmo com tudo correto, launchers Android às vezes mantêm cache do ícone; após instalar o novo .aab pode ser necessário reiniciar o aparelho para ver a troca.
