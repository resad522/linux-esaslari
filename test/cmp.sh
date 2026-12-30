# İstifadə: bash test/cmp.sh  (Windows + WSL Ubuntu)
cd "$(dirname "$0")"; export MSYS_NO_PATHCONV=1
tr -d '\r' < real.sh > real.lf
node sim.js > sim.out &
{ wsl.exe -d Ubuntu -- bash -c 'cat > /tmp/lab_real.sh' < real.lf; wsl.exe -d Ubuntu -- bash /tmp/lab_real.sh < cases.txt > real.out; wsl.exe -d Ubuntu -- rm /tmp/lab_real.sh; } &
wait
node cmp.js
