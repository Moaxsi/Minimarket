:- module(inventario, [estado_stock/2, venta_permitida/2, main/0]).

:- use_module(library(readutil), [read_line_to_string/2]).

estado_stock(Stock, agotado) :-
    Stock =< 0.
estado_stock(Stock, stock_bajo) :-
    Stock > 0,
    Stock =< 10.
estado_stock(Stock, disponible) :-
    Stock > 10.

venta_permitida(Stock, Cantidad) :-
    Cantidad > 0,
    Stock >= Cantidad.

main :-
    current_prolog_flag(argv, [Operacion]),
    leer_resultados(Operacion, Resultados),
    maplist(writeln, Resultados).

leer_resultados(Operacion, Resultados) :-
    read_line_to_string(user_input, Linea),
    (   Linea == end_of_file
    ->  Resultados = []
    ;   split_string(Linea, " ", "", Campos),
        maplist(number_string, Numeros, Campos),
        resultado(Operacion, Numeros, Resultado),
        Resultados = [Resultado | Siguientes],
        leer_resultados(Operacion, Siguientes)
    ).

resultado(estado, [Stock], Estado) :-
    estado_stock(Stock, Estado).
resultado(venta, [Stock, Cantidad], Resultado) :-
    (   venta_permitida(Stock, Cantidad)
    ->  Restante is Stock - Cantidad,
        estado_stock(Restante, Resultado)
    ;   Resultado = insuficiente
    ).
