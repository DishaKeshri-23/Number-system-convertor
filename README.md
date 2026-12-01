# Number System Converter (Binary, Octal, Decimal & Hexadecimal)

A clean, zero-dependency web application for converting integers and fractional numbers across **Binary (Base 2)**, **Octal (Base 8)**, **Decimal (Base 10)**, and **Hexadecimal (Base 16)**.

## Features
- **Live 4-way synchronization:** Type in any base and the other three update immediately.
- **Arbitrary-precision integers (`BigInt`) & exact rational fractions:** Supports numbers larger than 64 bits as well as fractional inputs like `10.625` or `1010.101`.
- **Negative numbers & Bit Inspector:** Displays bit length, byte width, 4-bit nibble grouping, and 8/16/32/64-bit two's complement encodings.
- **Step-by-step conversion math:** Shows positional expansion to Decimal and repeated division/multiplication to the target base.
- **Extras:** Copy buttons, dark/light theme toggle, sample presets, clickable history, and a `0–15` quick reference table.

## Open & Run in VS Code

1. Open VS Code -> **File -> Open Folder...** -> select `D:\Projects\number-system-converter`.
2. Start the website using any of these options:
   - **Live Server extension:** Right-click `index.html` -> **Open with Live Server**.
   - **VS Code Terminal (Python):**
     ```powershell
     python -m http.server 5500 --bind 127.0.0.1
     ```
     Then open **http://127.0.0.1:5500** in your browser.
   - **Direct file:** Double-click `index.html` in Windows Explorer.

## Run Automated Tests

```powershell
node --test tests/converter.test.js
```
