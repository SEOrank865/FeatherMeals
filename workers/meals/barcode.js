// Shared by the static planner and the Worker. Preserve leading zeroes.
globalThis.MealBarcode = (() => {
    const error = "That barcode number doesn't look right. Double-check the digits.";
    function check(body) {
        let sum = 0;
        for (let i=body.length-1, weight=3; i>=0; i--, weight=4-weight)
            sum += Number(body[i])*weight;
        return String((10-sum%10)%10);
    }

    function expand(code) {
        const [system,a,b,c,d,e,f,last] = code;
        const prefix = system+a+b;
        if (f <= "2") return prefix+f+"0000"+c+d+e+last;
        if (f === "3") return prefix+c+"00000"+d+e+last;
        if (f === "4") return prefix+c+d+"00000"+e+last;
        return prefix+c+d+e+"0000"+f+last;
    }

    const valid = code => check(code.slice(0,-1)) === code.at(-1);
    function normalize(value) {
        if (value == null || value === "") return {gtin:null};
        if (typeof value !== "string") return {error};
        let code = value.replace(/\D/g,"");
        if (code.length === 8 && /^[01]/.test(code)) {
            const upc = expand(code);
            if (valid(upc)) code = upc;
        }
        if (code.length === 11) code += check(code);
        if (![8,12,13,14].includes(code.length)) return {error};
        if (valid(code)) return {gtin:code.padStart(14,"0")};
        if (code.length !== 12) return {error};
        // Lookup only. Never insert a corrected invalid code.
        const body = "0"+code.slice(0,11);
        return {error,candidate:(body+check(body)).padStart(14,"0")};
    }
    return {normalize};
})();
